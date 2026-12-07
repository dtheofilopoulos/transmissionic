# Transmissionic web UI as a container image.
# Running it copies the web UI into the folder mounted at /out, which is the
# folder Transmission serves its web interface from (TRANSMISSION_WEB_HOME).
FROM busybox:stable
ARG VERSION=dev
LABEL org.opencontainers.image.title="Transmissionic" \
      org.opencontainers.image.description="Modern web interface for the Transmission BitTorrent daemon. Copies itself into Transmission's web folder." \
      org.opencontainers.image.source="https://github.com/dtheofilopoulos/Transmissionic" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version="${VERSION}"
ENV TRANSMISSIONIC_VERSION=${VERSION}
COPY dist/ /webui/
COPY docker/entrypoint.sh /entrypoint.sh
ENTRYPOINT ["/bin/sh", "/entrypoint.sh"]
