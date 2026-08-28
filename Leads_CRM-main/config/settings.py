import os
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SECRET_KEY = os.environ.get('SECRET_KEY', 'dummy-secret-key-for-dev')
DEBUG = os.environ.get('DEBUG', 'False').lower() == 'true'

# Store everything in UTC; individual features (e.g. the automation schedule)
# convert to their own configured local timezone where wall-clock time matters.
USE_TZ = True
TIME_ZONE = 'UTC'

allowed_hosts_raw = os.environ.get('ALLOWED_HOSTS', '*')
ALLOWED_HOSTS = [h.strip() for h in allowed_hosts_raw.split(',') if h.strip()]

INSTALLED_APPS = [
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.staticfiles',
    'rest_framework',
    'email_outreach',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.middleware.common.CommonMiddleware',
]

STATIC_URL = '/static/'
STATIC_ROOT = os.path.join(BASE_DIR, 'staticfiles')
STATICFILES_DIRS = [
    os.path.join(BASE_DIR, 'frontend', 'dist'),
] if os.path.exists(os.path.join(BASE_DIR, 'frontend', 'dist')) else []

STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'
ROOT_URLCONF = 'config.urls'
WSGI_APPLICATION = 'config.wsgi.application'

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': os.path.join(BASE_DIR, 'db.sqlite3'),
    }
}

# Encryption & Security Tokens
FIELD_ENCRYPTION_KEY = os.environ.get('FIELD_ENCRYPTION_KEY')
TOKEN_ENCRYPTION_KEY = os.environ.get('TOKEN_ENCRYPTION_KEY')
INTERNAL_SERVICE_TOKEN = os.environ.get('INTERNAL_SERVICE_TOKEN')
# Public base URL emails are sent with (e.g. for unsubscribe links) — must be
# the externally-reachable domain, not the app server's own localhost.
UNSUBSCRIBE_BASE_URL = os.environ.get('UNSUBSCRIBE_BASE_URL')

if DEBUG:
    # Development fallbacks
    if not FIELD_ENCRYPTION_KEY:
        FIELD_ENCRYPTION_KEY = 'Sisma9vs8ATWX2t8JKeOrBOKmQVA5c44FPyo97tmPaw='
    if not TOKEN_ENCRYPTION_KEY:
        TOKEN_ENCRYPTION_KEY = 'zL899DIzoI13iH9d1Hy7kA1H-9S67tzsvyMy3s6SUxs='
    if not INTERNAL_SERVICE_TOKEN:
        INTERNAL_SERVICE_TOKEN = 'dev-internal-token'
    if not UNSUBSCRIBE_BASE_URL:
        UNSUBSCRIBE_BASE_URL = 'http://localhost:8000'
else:
    # Strict validation in production (DEBUG=False)
    missing = []
    if not FIELD_ENCRYPTION_KEY:
        missing.append('FIELD_ENCRYPTION_KEY')
    if not TOKEN_ENCRYPTION_KEY:
        missing.append('TOKEN_ENCRYPTION_KEY')
    if not INTERNAL_SERVICE_TOKEN:
        missing.append('INTERNAL_SERVICE_TOKEN')
    if not UNSUBSCRIBE_BASE_URL:
        missing.append('UNSUBSCRIBE_BASE_URL')
    if missing:
        raise ImproperlyConfigured(f"Missing required production environment secrets: {', '.join(missing)}")

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'APP_DIRS': True,
    },
]

AWS_ACCESS_KEY_ID = os.environ.get('AWS_ACCESS_KEY_ID')
AWS_SECRET_ACCESS_KEY = os.environ.get('AWS_SECRET_ACCESS_KEY')
AWS_STORAGE_BUCKET_NAME = os.environ.get('AWS_STORAGE_BUCKET_NAME')

if all([AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_STORAGE_BUCKET_NAME]):
    DEFAULT_FILE_STORAGE = 'storages.backends.s3boto3.S3Boto3Storage'
else:
    DEFAULT_FILE_STORAGE = 'django.core.files.storage.FileSystemStorage'
