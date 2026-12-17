import json
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from flask import current_app


class EmailDeliveryError(Exception):
    pass


def send_email(to_address, subject, html_body):
    api_key = current_app.config.get("RESEND_API_KEY")
    from_address = current_app.config.get("RESEND_FROM_EMAIL")
    if not api_key or not from_address:
        raise EmailDeliveryError(
            "RESEND_API_KEY and RESEND_FROM_EMAIL must be configured."
        )

    payload = json.dumps(
        {
            "from": from_address,
            "to": [to_address],
            "subject": subject,
            "html": html_body,
        }
    ).encode("utf-8")
    request = Request(
        "https://api.resend.com/emails",
        data=payload,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=10) as response:
            if not 200 <= response.status < 300:
                raise EmailDeliveryError(
                    f"Resend returned HTTP {response.status}."
                )
    except HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise EmailDeliveryError(
            f"Resend rejected the email with HTTP {error.code}: {detail}"
        ) from error
    except URLError as error:
        raise EmailDeliveryError(
            f"Could not connect to Resend: {error.reason}"
        ) from error
    except TimeoutError as error:
        raise EmailDeliveryError("The Resend request timed out.") from error
