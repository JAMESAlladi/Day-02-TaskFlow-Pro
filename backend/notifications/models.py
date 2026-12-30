from django.conf import settings
from django.db import models


class Notification(models.Model):
    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    task = models.ForeignKey("tasks.Task", on_delete=models.CASCADE)
    kind = models.CharField(max_length=16, choices=[("assigned", "Assignment"), ("comment", "Comment")])
    created_at = models.DateTimeField(auto_now_add=True)
    read = models.BooleanField(default=False)

    class Meta:
        ordering = ["-id"]
        indexes = [models.Index(fields=["recipient", "read"])]

    @classmethod
    def notify(cls, task, actor, kind):
        recipients = {task.assignee_id}
        if kind == "comment":
            recipients.add(task.project.owner_id)
        cls.objects.bulk_create([
            cls(task=task, recipient_id=user_id, kind=kind)
            for user_id in recipients - {None, actor.pk}
        ])
