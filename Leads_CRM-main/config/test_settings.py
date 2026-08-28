"""
Test-only Django settings.
Inherits from config.settings but strips whitenoise and configures in-memory SQLite.
"""
import os

# Set DEBUG=True in test environment to use dev secret fallbacks
os.environ['DEBUG'] = 'True'

from config.settings import *  # noqa: F401, F403

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'django.middleware.common.CommonMiddleware',
]

STATICFILES_STORAGE = 'django.contrib.staticfiles.storage.StaticFilesStorage'

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': ':memory:',
        'TEST': {
            'NAME': ':memory:',
        },
    }
}
