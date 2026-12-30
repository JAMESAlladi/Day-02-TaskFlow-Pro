from rest_framework.routers import SimpleRouter

from .views import TaskViewSet

router = SimpleRouter(use_regex_path=False)
router.register("projects/<uuid:project_id>/tasks", TaskViewSet, basename="task")
urlpatterns = router.urls
