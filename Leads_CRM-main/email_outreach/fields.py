from django.db import models
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from cryptography.fernet import Fernet

class EncryptedCharField(models.TextField):
    """
    Transparently encrypts data at rest using cryptography.fernet.
    Requires FIELD_ENCRYPTION_KEY in Django settings.
    Inherits from TextField to safely accommodate base64 ciphertext overhead.
    """
    def get_fernet(self):
        key = getattr(settings, 'FIELD_ENCRYPTION_KEY', None)
        if not key:
            raise ImproperlyConfigured("FIELD_ENCRYPTION_KEY must be set in settings to use EncryptedCharField.")
        return Fernet(key)

    def get_prep_value(self, value):
        if value is None or value == '':
            return value
        f = self.get_fernet()
        return f.encrypt(str(value).encode('utf-8')).decode('utf-8')

    def from_db_value(self, value, expression, connection):
        if value is None or value == '':
            return value
        f = self.get_fernet()
        try:
            return f.decrypt(str(value).encode('utf-8')).decode('utf-8')
        except Exception as e:
            raise ValueError(f"Failed to decrypt database credential. The encryption key may have rotated or the data is corrupted. Error: {str(e)}")
