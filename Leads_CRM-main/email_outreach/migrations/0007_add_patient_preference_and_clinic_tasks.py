from django.db import migrations, models

class Migration(migrations.Migration):

    dependencies = [
        ('email_outreach', '0006_add_patient_name'),
    ]

    operations = [
        migrations.AddField(
            model_name='reminderconfig',
            name='api_endpoint',
            field=models.CharField(blank=True, max_length=255, null=True, help_text='API endpoint to fetch due patients, e.g. /api/reminders/annual-exam/'),
        ),
        migrations.CreateModel(
            name='PatientPreference',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('client_id', models.UUIDField(help_text='External practice/DPC ID')),
                ('patient_reference_id', models.CharField(db_index=True, max_length=255)),
                ('email_opted_in', models.BooleanField(default=True)),
                ('sms_opted_in', models.BooleanField(default=True)),
                ('is_unhappy', models.BooleanField(default=False, help_text='If true, skip REVIEW_REQUEST reminders')),
                ('manual_annual_exam_due_date', models.DateField(blank=True, help_text='Manual override for annual exam due date', null=True)),
                ('opted_out_at', models.DateTimeField(blank=True, help_text='When patient unsubscribed', null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'db_table': 'email_outreach_patient_preference',
                'unique_together': {('client_id', 'patient_reference_id')},
            },
        ),
        migrations.CreateModel(
            name='ClinicTaskList',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('client_id', models.UUIDField(help_text='External practice/DPC ID')),
                ('patient_reference_id', models.CharField(max_length=255)),
                ('patient_name', models.CharField(default='Patient', max_length=255)),
                ('patient_phone', models.CharField(blank=True, max_length=50, null=True)),
                ('task_reason', models.CharField(choices=[('NO_EMAIL', 'No Email Address'), ('OPTED_OUT', 'Patient Opted Out'), ('UNHAPPY', 'Patient Unhappy'), ('OTHER', 'Other')], help_text='Why this patient needs manual outreach', max_length=50)),
                ('reminder_type', models.CharField(help_text='Which reminder this task relates to (ANNUAL, LAB, 6_MONTH, REVIEW)', max_length=100)),
                ('status', models.CharField(choices=[('PENDING', 'Pending'), ('COMPLETED', 'Completed')], default='PENDING', max_length=20)),
                ('notes', models.TextField(blank=True, help_text='Staff notes', null=True)),
                ('assigned_staff', models.CharField(blank=True, max_length=255, null=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'db_table': 'email_outreach_clinic_task_list',
            },
        ),
        migrations.AddIndex(
            model_name='clinictasklist',
            index=models.Index(fields=['client_id', 'status'], name='ctl_client_status_idx'),
        ),
        migrations.AddIndex(
            model_name='clinictasklist',
            index=models.Index(fields=['client_id', 'reminder_type'], name='ctl_client_type_idx'),
        ),
        migrations.DeleteModel(
            name='OptOutList',
        ),
    ]
