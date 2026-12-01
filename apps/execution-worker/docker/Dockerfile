# EZgit execution sandbox image (docs/GIT-ENGINE.md §2, docs/SECURITY.md §4).
#
# Learner containers run this image with:
#   - a non-root user (`ezgit`)
#   - CPU / memory / PID limits set by the worker at container create
#   - NO docker socket, NO host mounts, NO secrets, non-privileged
#   - network access restricted by the worker (default: GitHub hosts only)
#
# Build:  docker build -t ezgit-executor:latest apps/execution-worker/docker
FROM node:22-alpine

RUN apk add --no-cache git git-lfs openssh-client tini \
  && addgroup -S ezgit && adduser -S ezgit -G ezgit \
  && mkdir -p /workspace /opt/ezgit && chown -R ezgit:ezgit /workspace /opt/ezgit

COPY exec-once.mjs /opt/ezgit/exec-once.mjs

USER ezgit
WORKDIR /workspace
ENV EZGIT_WORKSPACE=/workspace

# PID 1 reaps zombies; the container stays idle between `docker exec` calls.
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["sleep", "infinity"]
