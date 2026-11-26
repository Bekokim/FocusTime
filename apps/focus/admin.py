from django.contrib import admin

from .models import FocusSession


@admin.register(FocusSession)
class FocusSessionAdmin(admin.ModelAdmin):
    list_display = ('user', 'task', 'minutes', 'finished_at')
    search_fields = ('user__username', 'task')
