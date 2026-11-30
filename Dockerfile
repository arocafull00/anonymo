# --- Compilación ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Variables opcionales (ver .env.example)
ARG VITE_AUTHOR_NAME="" VITE_AUTHOR_URL="" VITE_AUTHOR_CTA="" VITE_REPO_URL=""
# SELF_HOST_MODEL=true descarga el modelo de IA y lo sirve desde el propio contenedor (sin Hugging Face)
ARG SELF_HOST_MODEL=false
RUN if [ "$SELF_HOST_MODEL" = "true" ]; then npm run download-model && export VITE_MODEL_HOST=/models/; fi && npm run build

# --- Servidor ---
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
