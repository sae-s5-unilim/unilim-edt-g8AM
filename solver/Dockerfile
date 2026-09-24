# Worker de génération des emplois du temps : il ne sert aucune requête, il dépile la table
# « generations ». Aucun port n'est exposé.
FROM python:3.13-slim

WORKDIR /solver

# Les dépendances d'abord : elles ne changent pas à chaque modification du code.
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Un utilisateur sans privilèges : le worker n'a besoin d'écrire nulle part.
RUN useradd --create-home --shell /usr/sbin/nologin solver
USER solver

CMD ["python", "worker.py"]
