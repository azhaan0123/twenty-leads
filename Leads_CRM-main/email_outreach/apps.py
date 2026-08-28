import logging
import os
import sys
import threading
import time

from django.apps import AppConfig

logger = logging.getLogger(__name__)

AUTOMATION_CHECK_INTERVAL_SECONDS = 15 * 60


class EmailOutreachConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'email_outreach'

    def ready(self):
        import email_outreach.signals  # noqa
        self._maybe_start_automation_thread()

    def _maybe_start_automation_thread(self):
        """
        Starts the background automation loop, but only in the process that's
        actually going to serve requests — never during `migrate`, `test`,
        `makemigrations`, `seed_synthetic_demo`, etc., and never in the
        `runserver` autoreloader's parent process (only its reloaded child).
        """
        if os.environ.get('DISABLE_AUTOMATION_THREAD') == '1':
            return

        argv = sys.argv
        is_management_command = len(argv) > 1 and os.path.basename(argv[0]) == 'manage.py'
        if is_management_command:
            subcommand = argv[1]
            if subcommand != 'runserver':
                return
            if os.environ.get('RUN_MAIN') != 'true' and '--noreload' not in argv:
                return  # this is the reloader's parent process; the reloaded child re-runs ready()

        thread = threading.Thread(target=self._automation_loop, name='automation-loop', daemon=True)
        thread.start()

    def _automation_loop(self):
        from django.db import connections
        from email_outreach.services import run_due_drips_if_scheduled, take_snapshot_if_scheduled

        while True:
            try:
                result = run_due_drips_if_scheduled()
                if result is not None:
                    logger.info("Automated drip run completed: %s", result)
            except Exception:
                logger.exception("Drip automation loop iteration failed")

            try:
                snapshot = take_snapshot_if_scheduled()
                if snapshot is not None:
                    logger.info("Nightly metrics snapshot taken: %s", snapshot)
            except Exception:
                logger.exception("Metrics snapshot loop iteration failed")

            for conn in connections.all():
                conn.close_if_unusable_or_obsolete()
            time.sleep(AUTOMATION_CHECK_INTERVAL_SECONDS)
