from django.db import migrations, models
import django.db.models.deletion

class Migration(migrations.Migration):

    dependencies = [
        ('email_outreach', '0003_align_spec'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='reminderconfig',
            name='attachment_url',
        ),
        migrations.CreateModel(
            name='ReminderAttachment',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('file', models.FileField(upload_to='attachments/')),
                ('filename', models.CharField(max_length=255)),
                ('is_inline', models.BooleanField(default=False)),
                ('content_id', models.CharField(blank=True, max_length=255, null=True)),
                ('reminder_config', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='attachments', to='email_outreach.reminderconfig')),
            ],
        ),
    ]
