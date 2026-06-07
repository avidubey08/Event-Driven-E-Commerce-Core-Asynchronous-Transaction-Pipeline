.PHONY: up down migrate createsuperuser logs shell test seed

up:
	docker compose up --build -d

down:
	docker compose down

migrate:
	docker compose exec web python manage.py migrate

createsuperuser:
	docker compose exec web python manage.py createsuperuser

seed:
	docker compose exec web python manage.py seed_db

logs:
	docker compose logs -f

shell:
	docker compose exec web python manage.py shell

test:
	docker compose exec web python manage.py test
