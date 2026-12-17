class Board {
    constructor(rows, columns, cellSize){
        this.rows = rows;
        this.columns = columns;
        this.cellSize = cellSize;

        this.grid = [];
        for (let row=0; row < this.rows; row++ ){
            this.grid[row] = [];
            for (let col = 0; col < this.columns; col++){
                this.grid[row][col] = 0;
            }
        }
    }

    draw(ctx){
        for (let row = 0; row < this.rows; row++){
            for (let col = 0; col < this.columns; col++){
                const x = col * this.cellSize;
                const y = row * this.cellSize;
                if (this.grid[row][col] !== 0){
                    ctx.fillStyle = this.grid[row][col];
                }
                else{
                    ctx.fillStyle = "#222";
                }
                ctx.fillRect(
                    x,
                    y,
                    this.cellSize,
                    this.cellSize
                );
                ctx.strokeStyle = "#555";
                ctx.strokeRect(
                    x,
                    y,
                    this.cellSize,
                    this.cellSize
                );
            }
        }

    }
    canMove(piece, offsetX, offsetY){
        for (let row = 0; row < piece.shape.length; row++){
            for (let col = 0; col < piece.shape[row].length; col++){
                if (piece.shape[row][col] === 1){
                    const newX = piece.x + col + offsetX;
                    const newY = piece.y + row + offsetY;
                    // check horizontal boundaries
                    if (newX < 0 || newX >= this.columns){
                        return false;
                    }
                    // check bottom boundary
                    if (newY >= this.rows){
                        return false;
                    }
                    // check whether another peice occupies this cell
                    if (newY >= 0 && this.grid[newY][newX] !== 0){
                        return false;
                    }
                }
            }
        }
        return true;
    }
    lockPiece(piece){
        for (let row = 0; row < piece.shape.length; row++){
            for (let col = 0; col < piece.shape[row].length; col++){
                if (piece.shape[row][col] === 1){
                    const boardX = piece.x + col;
                    const boardY = piece.y + row;

                    this.grid[boardY][boardX] = piece.colour;

                }
            }
        }
    }
    clearCompletedRows(){
        const remainingRows = this.grid.filter(
            row => !row.every(cell => cell !== 0)
        );
        const clearedRows = this.rows - remainingRows.length;
        this.grid = [
            ...Array.from(
                { length: clearedRows },
                () => Array(this.columns).fill(0)
            ),
            ...remainingRows
        ];
        return clearedRows;
    }
}
class Game {
    constructor(){
        this.canvas = document.querySelector('.game-board');
        if (!this.canvas) {
            throw new Error('Tetris canvas not found');
        }
        this.ctx = this.canvas.getContext('2d');
        this.nextCanvas = document.getElementById("next-piece");
        this.nextCtx = this.nextCanvas.getContext("2d");
        this.scoreElement = document.getElementById("score");
        this.linesElement = document.getElementById("lines");
        this.levelElement = document.getElementById("level");
        this.personalBestElement = document.getElementById("personal-best");
        this.recordElement = document.getElementById("all-time-record");
        this.statusElement = document.getElementById("game-status");
        this.startButton = document.getElementById("start-button");
        this.pauseButton = document.getElementById("pause-button");
        this.shapes = [
            { name: "I", colour: "cyan", shape: [[1, 1, 1, 1]] },
            { name: "O", colour: "yellow", shape: [[1, 1], [1, 1]] },
            { name: "T", colour: "purple", shape: [[0, 1, 0], [1, 1, 1]] },
            { name: "S", colour: "green", shape: [[0, 1, 1], [1, 1, 0]] },
            { name: "Z", colour: "red", shape: [[1, 1, 0], [0, 1, 1]] },
            { name: "J", colour: "blue", shape: [[1, 0, 0], [1, 1, 1]] },
            { name: "L", colour: "orange", shape: [[0, 0, 1], [1, 1, 1]] },
        ];
        this.state = "idle";
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.bag = [];
        this.tracker = null;
        this.music = new TetrisMusic();
        this.reset();
        this.startButton.addEventListener("click", () => {
            if (this.state === "idle") {
                this.start();
            } else {
                this.restart();
            }
        });
        this.pauseButton.addEventListener("click", () => this.togglePause());
        document.getElementById("music-button").addEventListener("click", (event) => {
            const enabled = this.music.toggle();
            event.currentTarget.textContent = `Music: ${enabled ? "On" : "Off"}`;
        });
        document.querySelectorAll("[data-action]").forEach((button) => {
            button.addEventListener("click", () => this.perform(button.dataset.action));
        });
        document.addEventListener("keydown", (event) => this.handleKeyPress(event));
        this.draw();
    }

    drawFromBag(){
        if (this.bag.length === 0){
            this.bag = [...this.shapes];
            for (let index = this.bag.length - 1; index > 0; index--){
                const swapIndex = Math.floor(Math.random() * (index + 1));
                [this.bag[index], this.bag[swapIndex]] = [
                    this.bag[swapIndex], this.bag[index]
                ];
            }
        }
        return this.bag.pop();
    }

    createRandomPiece(){
        const selectedShape = this.nextShape;
        this.nextShape = this.drawFromBag();
        return new Piece(
            selectedShape.shape,
            selectedShape.colour,
            Math.floor((this.board.columns - selectedShape.shape[0].length) / 2),
            0
        );
    }

    start(){
        this.state = "running";
        this.tracker = window.GameTracker.start("tetris");
        this.startButton.textContent = "Restart";
        this.pauseButton.textContent = "Pause";
        this.statusElement.textContent = "Playing";
        this.scheduleTick();
    }

    restart(){
        this.endCurrentRun();
        this.reset();
        this.start();
    }

    reset(){
        clearTimeout(this.gameInterval);
        this.board = new Board(20, 10, 30);
        this.score = 0;
        this.lines = 0;
        this.level = 1;
        this.bag = [];
        this.nextShape = this.drawFromBag();
        this.piece = this.createRandomPiece();
        this.state = "idle";
        this.scoreElement.textContent = "0";
        this.linesElement.textContent = "0";
        this.levelElement.textContent = "1";
        this.statusElement.textContent = "Ready";
        this.pauseButton.textContent = "Pause";
        this.draw();
    }

    endCurrentRun(){
        clearTimeout(this.gameInterval);
        if (this.tracker){
            this.tracker.finish(this.score);
            this.tracker = null;
        }
    }

    scheduleTick(){
        if (this.state !== "running"){
            return;
        }
        this.gameInterval = setTimeout(() => {
            this.update();
            this.scheduleTick();
        }, Math.max(90, 500 - (this.level - 1) * 40));
    }

    togglePause(){
        if (this.state === "running"){
            clearTimeout(this.gameInterval);
            this.state = "paused";
            this.tracker?.pause();
            this.pauseButton.textContent = "Resume";
            this.statusElement.textContent = "Paused";
        } else if (this.state === "paused"){
            this.state = "running";
            this.tracker?.resume();
            this.pauseButton.textContent = "Pause";
            this.statusElement.textContent = "Playing";
            this.scheduleTick();
        }
    }

    update(){
        if (this.board.canMove(this.piece, 0, 1)){
            this.piece.moveDown();
        } else {
            this.lockAndSpawn();
        }
        this.draw();
    }

    lockAndSpawn(){
        this.board.lockPiece(this.piece);
        this.updateScore(this.board.clearCompletedRows());
        this.piece = this.createRandomPiece();
        if (!this.board.canMove(this.piece, 0, 0)){
            this.state = "over";
            clearTimeout(this.gameInterval);
            this.statusElement.textContent = "Game over";
            this.pauseButton.textContent = "Pause";
            const tracker = this.tracker;
            this.tracker = null;
            tracker?.finish(this.score).then((result) => {
                if (result){
                    this.personalBestElement.textContent = result.personal_best;
                    this.recordElement.textContent = result.all_time_record;
                }
            });
        }
    }

    updateScore(clearedRows){
        const pointsByRows = [0, 100, 300, 500, 800];
        this.score += pointsByRows[clearedRows] * this.level;
        this.lines += clearedRows;
        this.level = Math.floor(this.lines / 10) + 1;
        this.scoreElement.textContent = this.score;
        this.linesElement.textContent = this.lines;
        this.levelElement.textContent = this.level;
        this.tracker?.setScore(this.score);
    }

    draw(){
        this.board.draw(this.ctx);
        if (this.piece && this.state !== "over"){
            this.piece.draw(this.ctx, this.board.cellSize);
        }
        this.drawNextPiece();
    }

    drawNextPiece(){
        this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        this.nextCtx.fillStyle = "#101820";
        this.nextCtx.fillRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);
        const cellSize = 24;
        const shape = this.nextShape.shape;
        const offsetX = (this.nextCanvas.width - shape[0].length * cellSize) / 2;
        const offsetY = (this.nextCanvas.height - shape.length * cellSize) / 2;
        shape.forEach((row, rowIndex) => row.forEach((cell, columnIndex) => {
            if (cell){
                const x = offsetX + columnIndex * cellSize;
                const y = offsetY + rowIndex * cellSize;
                this.nextCtx.fillStyle = this.nextShape.colour;
                this.nextCtx.fillRect(x, y, cellSize, cellSize);
                this.nextCtx.strokeStyle = "#ffffff";
                this.nextCtx.strokeRect(x, y, cellSize, cellSize);
            }
        }));
    }

    perform(action){
        if (this.state !== "running"){
            return;
        }
        if (action === "left" && this.board.canMove(this.piece, -1, 0)){
            this.piece.moveLeft();
        } else if (action === "right" && this.board.canMove(this.piece, 1, 0)){
            this.piece.moveRight();
        } else if (action === "down" && this.board.canMove(this.piece, 0, 1)){
            this.piece.moveDown();
        } else if (action === "rotate"){
            const shape = this.piece.getRotatedShape();
            const kick = [0, -1, 1, -2, 2].find((offset) =>
                this.board.canMove({
                    ...this.piece,
                    shape,
                    x: this.piece.x + offset,
                }, 0, 0)
            );
            if (kick !== undefined){
                this.piece.x += kick;
                this.piece.rotate();
            }
        } else if (action === "drop"){
            clearTimeout(this.gameInterval);
            let dropped = 0;
            while (this.board.canMove(this.piece, 0, 1)){
                this.piece.moveDown();
                dropped++;
            }
            this.score += dropped * 2;
            this.scoreElement.textContent = this.score;
            this.tracker?.setScore(this.score);
            this.lockAndSpawn();
            this.draw();
            this.scheduleTick();
            return;
        }
        this.draw();
    }

    handleKeyPress(event){
        if (event.key.toLowerCase() === "p"){
            this.togglePause();
            return;
        }
        const actions = {
            ArrowLeft: "left",
            ArrowRight: "right",
            ArrowDown: "down",
            ArrowUp: "rotate",
            " ": "drop",
        };
        if (actions[event.key]){
            event.preventDefault();
            this.perform(actions[event.key]);
        }
    }
}

class TetrisMusic{
    constructor(){
        this.context = null;
        this.enabled = false;
        this.noteIndex = 0;
        this.notes = [64, 67, 71, 76, 71, 67, 62, 66, 69, 74, 69, 66,
            60, 64, 67, 72, 67, 64, 59, 62, 67, 71, 67, 62];
    }

    toggle(){
        this.enabled = !this.enabled;
        if (this.enabled){
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.context = this.context || new AudioContext();
            this.context.resume();
            this.playNote();
            this.timer = setInterval(() => this.playNote(), 180);
        } else {
            clearInterval(this.timer);
        }
        return this.enabled;
    }

    playNote(){
        if (!this.context){
            return;
        }
        const now = this.context.currentTime;
        const note = this.notes[this.noteIndex++ % this.notes.length];
        const oscillator = this.context.createOscillator();
        const gain = this.context.createGain();
        oscillator.type = "square";
        oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        oscillator.connect(gain);
        gain.connect(this.context.destination);
        oscillator.start(now);
        oscillator.stop(now + 0.16);
    }
}

class Piece {
    constructor(shape, colour, x, y){
        this.shape = shape;
        this.colour = colour;
        this.x = x;
        this.y = y;

    }
    draw(ctx, cellSize){
        for(let row = 0; row<this.shape.length; row++){
            for(let col = 0; col<this.shape[row].length; col++){
                if(this.shape[row][col]===1){
                    const pixelX = (this.x + col) * cellSize;
                    const pixelY = (this.y + row) * cellSize;
                    ctx.fillStyle = this.colour;
                    ctx.fillRect(
                        pixelX,
                        pixelY,
                        cellSize,
                        cellSize
                    );
                    ctx.strokeStyle = "#ffffff";
                    ctx.strokeRect(
                        pixelX,
                        pixelY,
                        cellSize,
                        cellSize
                    );
                }
            }
        }
    }
    moveLeft(){
        this.x--;
    }

    moveRight(){
        this.x++;
    }
    moveDown(){
        this.y++;
    }
    getRotatedShape(){

        const rows = this.shape.length;
        const columns = this.shape[0].length;

        const rotated = [];

        for (let col = 0; col < columns; col++){

            rotated[col] = [];

            for (let row = rows - 1; row >= 0; row--){

                rotated[col].push(this.shape[row][col]);

            }
        }

        return rotated;
    }

    rotate(){
            this.shape = this.getRotatedShape();
    }

}
const game = new Game();
game.start();

