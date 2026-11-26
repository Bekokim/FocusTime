from django.contrib import admin

from .models import Preferences


@admin.register(Preferences)
class PreferencesAdmin(admin.ModelAdmin):
    list_display = ('user', 'focus_minutes', 'short_break_minutes', 'long_break_minutes', 'daily_goal_minutes')
    search_fields = ('user__username',)
