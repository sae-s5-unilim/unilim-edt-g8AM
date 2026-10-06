FROM ubuntu:24.04

ARG WWWGROUP=1000
ARG MYSQL_CLIENT=mariadb-client

WORKDIR /var/www/html

ENV DEBIAN_FRONTEND=noninteractive
ENV TZ=UTC

RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

RUN apt-get update \
    && apt-get install -y gnupg gosu curl ca-certificates zip unzip git supervisor sqlite3 libcap2-bin libpng-dev dnsutils librsvg2-bin fswatch ffmpeg \
    && curl -sS 'https://keyserver.ubuntu.com/pks/lookup?op=get&search=0x14aa40ec0831756756d7f66c4f4ea0aae5267a6c' | gpg --dearmor | tee /etc/apt/keyrings/ppa_ondrej_php.gpg > /dev/null \
    && echo "deb [signed-by=/etc/apt/keyrings/ppa_ondrej_php.gpg] https://ppa.launchpadcontent.net/ondrej/php/ubuntu noble main" > /etc/apt/sources.list.d/ppa_ondrej_php.list \
  && apt-get update \
  && apt-get install -y php8.3-cli php8.3-dev php8.3-fpm nginx \
       php8.3-pgsql php8.3-sqlite3 php8.3-gd php8.3-imagick \
       php8.3-curl php8.3-imap php8.3-mysql php8.3-mbstring \
       php8.3-xml php8.3-zip php8.3-bcmath php8.3-soap \
       php8.3-intl php8.3-readline php8.3-ldap \
       php8.3-msgpack php8.3-igbinary php8.3-redis php8.3-swoole \
       php8.3-memcached php8.3-pcov php8.3-xdebug \
    && curl -sLS https://getcomposer.org/installer | php -- --install-dir=/usr/bin/ --filename=composer \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs ${MYSQL_CLIENT} \
    && npm install -g npm \
    && apt-get -y autoremove \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/* /tmp/* /var/tmp/*

RUN setcap "cap_net_bind_service=+ep" /usr/bin/php8.3

RUN groupadd --force -g $WWWGROUP sail \
    && useradd -ms /bin/bash --no-user-group -g $WWWGROUP -u 1337 sail

# Configure PHP-FPM to run with multiple workers and as 'sail' user
RUN sed -ri 's/^user = .*/user = sail/' /etc/php/8.3/fpm/pool.d/www.conf \
  && sed -ri 's/^group = .*/group = sail/' /etc/php/8.3/fpm/pool.d/www.conf \
  && sed -ri 's|^listen = .*|listen = 127.0.0.1:9000|' /etc/php/8.3/fpm/pool.d/www.conf \
  && sed -ri 's/^;?pm = .*/pm = dynamic/' /etc/php/8.3/fpm/pool.d/www.conf \
  && sed -ri 's/^;?pm.max_children = .*/pm.max_children = 12/' /etc/php/8.3/fpm/pool.d/www.conf \
  && sed -ri 's/^;?pm.start_servers = .*/pm.start_servers = 4/' /etc/php/8.3/fpm/pool.d/www.conf \
  && sed -ri 's/^;?pm.min_spare_servers = .*/pm.min_spare_servers = 2/' /etc/php/8.3/fpm/pool.d/www.conf \
  && sed -ri 's/^;?pm.max_spare_servers = .*/pm.max_spare_servers = 6/' /etc/php/8.3/fpm/pool.d/www.conf \
  && mkdir -p /run/php \
  && chown -R sail:sail /run/php /var/www/html

# Nginx setup for Laravel (serve /public)
COPY docker/nginx/default.conf /etc/nginx/sites-available/default
RUN ln -sf /etc/nginx/sites-available/default /etc/nginx/sites-enabled/default \
  && mkdir -p /var/www/html/public \
  && chown -R sail:sail /var/www/html

COPY composer.json composer.lock package.json ./
RUN chown -R sail:sail /var/www/html

RUN gosu sail composer install --no-interaction --optimize-autoloader --no-scripts \
    && gosu sail npm install --package-lock-only \
    && gosu sail npm ci

RUN echo '#!/usr/bin/env bash\n\
set -e\n\
\n\
cd /var/www/html\n\
\n\
mkdir -p storage/framework/{sessions,views,cache}\n\
mkdir -p storage/logs\n\
mkdir -p bootstrap/cache\n\
\n\
chown -R sail:sail /var/www/html/storage /var/www/html/bootstrap/cache\n\
chmod -R 775 /var/www/html/storage /var/www/html/bootstrap/cache\n\
\n\
until gosu sail php -r "new PDO(\\"mysql:host=mariadb;dbname=provisional_calendar\\", \\"root\\", \\"\\");" > /dev/null 2>&1; do\n\
  sleep 2\n\
done\n\
\n\
gosu sail php artisan migrate --force\n\
\n\
if ! gosu sail php artisan tinker --execute="echo \\\\App\\\\Models\\\\Role::count();" 2>/dev/null | grep -q "[1-9]"; then\n\
  gosu sail php artisan db:seed --force\n\
fi\n\
\n\
# Start PHP-FPM (multiple workers), Nginx and the queue worker\n\
php-fpm8.3 -F &\n\
nginx -g "daemon off;" &\n\
gosu sail php artisan queue:work --sleep=3 --tries=3 &\n\
\n\
gosu sail npm install\n\
gosu sail npm run dev &\n\
\n\
wait -n\n\
\n\
exit $?' > /usr/local/bin/start-container \
    && chmod +x /usr/local/bin/start-container

EXPOSE 80 5173

ENTRYPOINT ["start-container"]
