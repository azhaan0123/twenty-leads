import json
import re
import datetime
from django.core.signing import TimestampSigner, BadSignature, SignatureExpired
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from cryptography.fernet import Fernet

def parse_csv_date(val):
    if not val or not str(val).strip():
        return None
    val_str = str(val).strip()
    for fmt in ('%Y-%m-%d', '%Y/%m/%d', '%m/%d/%Y', '%m-%d-%Y', '%d %b %Y', '%b %d, %Y', '%Y-%m-%d %H:%M:%S'):
        try:
            return datetime.datetime.strptime(val_str, fmt).date()
        except ValueError:
            pass
    try:
        return datetime.date.fromisoformat(val_str[:10])
    except ValueError:
        pass
    return None

def parse_csv_datetime(val):
    if not val or not str(val).strip():
        return None
    val_str = str(val).strip()
    for fmt in ('%Y-%m-%d %H:%M:%S', '%Y-%m-%d %H:%M', '%Y/%m/%d %H:%M:%S', '%m/%d/%Y %H:%M', '%Y-%m-%dT%H:%M:%S', '%Y-%m-%dT%H:%M:%S.%fZ'):
        try:
            return datetime.datetime.strptime(val_str, fmt)
        except ValueError:
            pass
    try:
        d = parse_csv_date(val)
        if d:
            return datetime.datetime.combine(d, datetime.time.min)
    except Exception:
        pass
    return None

def parse_csv_bool(val):
    if not val:
        return False
    val_str = str(val).strip().lower()
    return val_str in ('true', 'yes', '1', 't', 'y', 'checked')


def normalize_phone(value):
    """Strips everything but digits, so differently-formatted entries of the
    same number ("(540) 692-6132" vs "540-692-6132") compare equal."""
    if not value:
        return None
    digits = re.sub(r'\D', '', str(value))
    return digits or None


def find_duplicate_lead(email=None, phone=None, exclude_pk=None):
    """Returns (lead, matched_field) for the first existing Lead whose email
    (case-insensitive) or phone (digits-only) matches, or None if neither is
    already in use. exclude_pk lets an update ignore the lead being edited."""
    from .models import Lead

    email_clean = email.strip() if email else None
    phone_norm = normalize_phone(phone)
    if not email_clean and not phone_norm:
        return None

    qs = Lead.objects.all()
    if exclude_pk is not None:
        qs = qs.exclude(pk=exclude_pk)

    if email_clean:
        match = qs.filter(email__iexact=email_clean).first()
        if match:
            return match, 'email'

    if phone_norm:
        for lead in qs.exclude(phone__isnull=True).exclude(phone=''):
            if normalize_phone(lead.phone) == phone_norm:
                return lead, 'phone'

    return None


class TokenService:
    @staticmethod
    def get_fernet():
        key = getattr(settings, 'TOKEN_ENCRYPTION_KEY', None)
        if not key:
            raise ImproperlyConfigured("TOKEN_ENCRYPTION_KEY is required for TokenService")
        return Fernet(key)

    @staticmethod
    def generate_token(client_id: str, patient_reference_id: str) -> str:
        f = TokenService.get_fernet()
        payload = json.dumps({
            "client_id": str(client_id), 
            "patient_reference_id": str(patient_reference_id)
        })
        encrypted_payload = f.encrypt(payload.encode('utf-8')).decode('utf-8')
        signer = TimestampSigner()
        return signer.sign(encrypted_payload)

    @staticmethod
    def validate_token(token: str, max_age: int = 86400 * 30):
        signer = TimestampSigner()
        try:
            encrypted_payload = signer.unsign(token, max_age=max_age)
            f = TokenService.get_fernet()
            decrypted_payload = f.decrypt(encrypted_payload.encode('utf-8')).decode('utf-8')
            return json.loads(decrypted_payload)
        except (BadSignature, SignatureExpired, ValueError):
            return None
