import logging
import socket
from email.mime.image import MIMEImage
from smtplib import (
    SMTPException, 
    SMTPAuthenticationError, 
    SMTPServerDisconnected, 
    SMTPDataError,
    SMTPRecipientsRefused
)
from django.core.mail import EmailMultiAlternatives, get_connection
from typing import Optional, List, Any

logger = logging.getLogger(__name__)

class SMTPConfigurationError(Exception):
    pass

class SMTPTransientError(Exception):
    pass

class SecureEmailService:
    @staticmethod
    def get_client_connection(smtp_config) -> Any:
        port = int(smtp_config.port) if smtp_config.port else 587
        host = smtp_config.host or 'smtp.gmail.com'
        
        if not all([host, port, smtp_config.username, smtp_config.password]):
            logger.error("Client ID %s has incomplete SMTP configuration.", smtp_config.client_id)
            raise SMTPConfigurationError(f"Incomplete SMTP config for client {smtp_config.client_id}")

        use_ssl = (port == 465)
        use_tls = not use_ssl
        password = str(smtp_config.password).replace(' ', '').strip()

        return get_connection(
            host=host,
            port=port,
            username=smtp_config.username,
            password=password,
            use_tls=use_tls,
            use_ssl=use_ssl,
            fail_silently=False,
            timeout=10,
        )

    @classmethod
    def send_secure_email(
        cls, 
        smtp_config, 
        subject: str, 
        body: str, 
        recipient_list: List[str], 
        html_body: Optional[str] = None,
        reply_to: Optional[List[str]] = None,
        attachments: Optional[List[dict]] = None,
        headers: Optional[dict] = None
    ) -> bool:
        if not recipient_list:
            logger.warning("Attempted to send email with empty recipient list for client ID %s.", getattr(smtp_config, 'client_id', 'Unknown'))
            return False

        try:
            connection = cls.get_client_connection(smtp_config)
            email_msg = EmailMultiAlternatives(
                subject=subject,
                body=body,
                from_email=smtp_config.from_address,
                to=recipient_list,
                reply_to=reply_to,
                connection=connection,
                headers=headers,
            )

            if html_body:
                email_msg.attach_alternative(html_body, "text/html")

            if attachments:
                for att in attachments:
                    if att.get('is_inline') and att.get('content_id'):
                        try:
                            mime_image = MIMEImage(att['content'])
                            mime_image.add_header('Content-ID', f"<{att['content_id']}>")
                            mime_image.add_header('Content-Disposition', 'inline', filename=att['filename'])
                            email_msg.attach(mime_image)
                        except TypeError:
                            email_msg.attach(att['filename'], att['content'], att['mimetype'])
                    else:
                        email_msg.attach(att['filename'], att['content'], att['mimetype'])

            with connection:
                email_msg.send()
            logger.info("=== PHYSICAL SMTP DISPATCH SUCCESS TO %s ===", recipient_list)
            return True
            
        except SMTPAuthenticationError:
            logger.error("SMTP Auth failed for client ID %s. Check credentials.", smtp_config.client_id)
            return False
            
        except SMTPRecipientsRefused:
            logger.error("SMTP Recipient Refused for client ID %s.", smtp_config.client_id)
            return False

        except SMTPServerDisconnected as e:
            logger.warning("Network issue connecting to SMTP for client ID %s: %s", smtp_config.client_id, str(e))
            return False

        except SMTPDataError:
            logger.error("SMTP Data Error for client ID %s.", smtp_config.client_id)
            return False
            
        except SMTPException:
            logger.error("Generic SMTP protocol error for client ID %s.", smtp_config.client_id)
            return False

        except (TimeoutError, socket.timeout, OSError) as e:
            logger.warning("Network issue connecting to SMTP for client ID %s: %s", smtp_config.client_id, str(e))
            return False

        except Exception as e:
            logger.critical("Unexpected systemic error sending email for client ID %s: %s", smtp_config.client_id, str(e))
            return False
