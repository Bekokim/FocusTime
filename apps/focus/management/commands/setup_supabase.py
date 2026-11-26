from django.core.management import BaseCommand, CommandError, call_command
from django.db import connection

from core.postgresql.base import SCHEMA


class Command(BaseCommand):
    help = 'Create the private FocusTime schema and apply Django migrations.'

    def handle(self, *args, **options):
        if connection.settings_dict['ENGINE'] != 'core.postgresql':
            raise CommandError('Configure a PostgreSQL DATABASE_URL before setting up Supabase.')

        with connection.cursor() as cursor:
            cursor.execute(f'CREATE SCHEMA IF NOT EXISTS {connection.ops.quote_name(SCHEMA)}')
            cursor.execute('SELECT current_schema()')
            if cursor.fetchone()[0] != SCHEMA:
                raise CommandError('The configured PostgreSQL role cannot use the FocusTime schema.')

        call_command('migrate', interactive=False, verbosity=options['verbosity'], stdout=self.stdout)
