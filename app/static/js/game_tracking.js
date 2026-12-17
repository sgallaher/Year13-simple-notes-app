(() => {
    let activeTracker = null;

    function start(game) {
        if (activeTracker) {
            activeTracker.finish();
        }

        const csrfToken = document.querySelector(
            'meta[name="csrf-token"]'
        )?.content;
        let sessionId;
        const sessionPromise = fetch("/game-sessions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken,
            },
            body: JSON.stringify({ game }),
        }).then((response) => {
            if (!response.ok) {
                throw new Error("Could not start game session");
            }
            return response.json();
        }).then((data) => {
            sessionId = data.session_id;
            return sessionId;
        });

        let score = 0;
        let totalMilliseconds = 0;
        let lastTick = performance.now();
        let paused = false;
        let closed = false;
        let saving = Promise.resolve();

        const elapsedSeconds = () => {
            const now = performance.now();
            if (!paused && !document.hidden) {
                totalMilliseconds += now - lastTick;
            }
            lastTick = now;
            return Math.floor(totalMilliseconds / 1000);
        };

        const save = (ended = false) => {
            const duration = elapsedSeconds();
            saving = saving.then(async () => {
                const id = sessionId || await sessionPromise;
                const response = await fetch(`/game-sessions/${id}`, {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        "X-CSRFToken": csrfToken,
                    },
                    body: JSON.stringify({
                        score,
                        duration_seconds: duration,
                        ended,
                    }),
                    keepalive: ended,
                });
                if (!response.ok) {
                    throw new Error("Could not save game session");
                }
                return response.json();
            }).catch((error) => {
                console.error(error);
                return null;
            });
            return saving;
        };

        const tracker = {
            setScore(value) {
                score = Math.max(score, Math.floor(value) || 0);
            },
            pause() {
                elapsedSeconds();
                paused = true;
            },
            resume() {
                lastTick = performance.now();
                paused = false;
            },
            finish(value) {
                if (typeof value === "number") {
                    this.setScore(value);
                }
                if (closed) {
                    return saving;
                }
                closed = true;
                clearInterval(heartbeat);
                const result = save(true);
                if (activeTracker === tracker) {
                    activeTracker = null;
                }
                return result;
            },
        };

        const heartbeat = setInterval(() => {
            if (!closed && !document.hidden && !paused) {
                save();
            }
        }, 10000);
        document.addEventListener("visibilitychange", () => {
            if (document.hidden && !closed) {
                save();
            } else if (!document.hidden) {
                lastTick = performance.now();
            }
        });
        activeTracker = tracker;
        return tracker;
    }

    window.addEventListener("pagehide", () => {
        if (activeTracker) {
            activeTracker.finish();
        }
    });
    window.GameTracker = { start };
})();