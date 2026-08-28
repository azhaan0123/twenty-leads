from django.db import migrations, models

class Migration(migrations.Migration):

    dependencies = [
        ('email_outreach', '0002_add_from_address'),
    ]

    operations = [
        migrations.AddField(
            model_name='emailsendlog',
            name='target_event_date',
            field=models.DateField(default='2026-08-04', help_text='The date of the actual event (e.g. appointment date) this email is reminding about'),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name='reminderqueue',
            name='target_event_date',
            field=models.DateField(default='2026-08-04', help_text='The date of the actual event (e.g. appointment date) this email is reminding about'),
            preserve_default=False,
        ),
        migrations.AlterField(
            model_name='clientsmtpconfig',
            name='use_ssl',
            field=models.BooleanField(default=True, editable=False, help_text='Always True per spec'),
        ),
        migrations.AddIndex(
            model_name='emailsendlog',
            index=models.Index(fields=['client_id', 'patient_reference_id', 'reminder_type', 'target_event_date'], name='email_outre_client__c54c34_idx'),
        ),
    ]
