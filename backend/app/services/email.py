import logging
import smtplib
from email.message import EmailMessage
from typing import Optional

from fastapi import HTTPException

from app.core.config import settings

logger = logging.getLogger(__name__)


def _build_sender() -> str:
    return (
        f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>"
        if settings.SMTP_FROM_NAME
        else settings.SMTP_FROM_EMAIL
    )


def _normalized_password() -> Optional[str]:
    if not settings.SMTP_PASSWORD:
        return None
    return settings.SMTP_PASSWORD.replace(" ", "").strip()


def send_email(
    recipient_email: str,
    subject: str,
    body_lines: list[str],
    *,
    attachment_bytes: Optional[bytes] = None,
    attachment_name: Optional[str] = None,
    attachment_type: str = "application/octet-stream",
) -> None:
    if not settings.SMTP_HOST or not settings.SMTP_FROM_EMAIL:
        raise HTTPException(status_code=500, detail="Email service is not configured")

    recipient_email = recipient_email.strip()

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = _build_sender()
    message["To"] = recipient_email
    message.set_content("\n".join(body_lines))

    if attachment_bytes and attachment_name:
        main_type, sub_type = attachment_type.split("/", 1)
        message.add_attachment(
            attachment_bytes,
            maintype=main_type,
            subtype=sub_type,
            filename=attachment_name,
        )

    smtp_class = smtplib.SMTP_SSL if settings.SMTP_USE_SSL else smtplib.SMTP

    try:
        with smtp_class(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20) as server:
            server.ehlo()
            if settings.SMTP_USE_TLS and not settings.SMTP_USE_SSL:
                server.starttls()
                server.ehlo()
            if settings.SMTP_USERNAME and _normalized_password():
                server.login(settings.SMTP_USERNAME.strip(), _normalized_password())
            server.send_message(message)
    except smtplib.SMTPAuthenticationError:
        logger.exception("SMTP authentication failed while sending email")
        raise HTTPException(status_code=500, detail="Email login failed. Check SMTP username or app password.")
    except Exception as exc:
        logger.exception("Failed to send email")
        raise HTTPException(status_code=500, detail=f"Failed to send email: {exc}")


def send_reset_otp_email(recipient_email: str, otp: str, expires_in_minutes: int) -> None:
    send_email(
        recipient_email,
        "Your Odoo Cafe password reset OTP",
        [
            "Hello,",
            "",
            "You requested an OTP to reset your Odoo Cafe password.",
            f"Your OTP is: {otp}",
            f"This OTP will expire in {expires_in_minutes} minutes.",
            "",
            "If you did not request this, please ignore this email.",
        ],
    )
