# Social Interactions Service

Node.js + Express, puerto **8083**. Perfiles, publicaciones, seguir, likes, comentarios y guardados.

## Estructura (DDD, como los demás servicios)

```
profile/   perfiles y seguir
post/      publicaciones, likes, guardados y comentarios
  domain/          reglas (model) y puertos (repositories)
  application/     casos de uso: comandos y consultas
  infrastructure/  Supabase y Digital Closet
  interfaces/      rutas HTTP
shared/    errores, validación, cliente Supabase, IAM y soporte HTTP
app.js     composición   social-interaction-service.js  arranque
```

## Arrancar

1. Copiar `.env.example` a `.env` y pegar la clave secreta del proyecto Supabase `mirage-social-store`
   (Settings → API Keys → Secret keys).
2. Tener encendidos IAM (8080) y, para compartir outfits, Digital Closet (8081).
3. `./run.ps1`

Pruebas: `npm test` (no necesitan base de datos).

Base de datos: aplicar `supabase/migrations/` (ya aplicada en `mirage-social-store`).

Swagger: <http://localhost:8083/docs> (contrato en `docs/openapi.json`).

## Rutas (`/api/v1/social`, todas con `Authorization: Bearer <token de IAM>`)

| Método y ruta | Qué hace |
|---|---|
| `GET /me`, `PUT /me` `{username, display_name, bio}` | Mi perfil (se crea solo la primera vez) |
| `GET /people?q=`, `GET /people/{id}` | Buscar y ver perfiles |
| `PUT` / `DELETE /people/{id}/follow` | Seguir / dejar de seguir |
| `GET /posts?mode=all\|following\|saved&author=&q=&before=` | Publicaciones |
| `POST /posts` `{kind: PHOTO\|OUTFIT\|LOOK, caption, photo (base64), outfit_id}` | Publicar una foto (puede etiquetar un outfit), un outfit o su look guardado |
| `GET` / `DELETE /posts/{id}` | Ver / borrar la mía |
| `PUT` / `DELETE /posts/{id}/like` y `/save` | Like y guardar |
| `GET` / `POST /posts/{id}/comments` `{body}`, `DELETE /comments/{id}` | Comentarios |

`GET /health` no pide token.

## Decisiones

- Todo lo publicado lo ve cualquier usuario con sesión.
- El closet sigue privado: al publicar se **copian** las fotos al bucket privado `social-images`;
  se entregan con enlaces temporales de 1 hora.
- Copiar un outfit lo hace la app: crea esas prendas en el closet propio, marcadas como referencia.
- No hay webhook: la app llama al servicio, y el servicio consulta IAM y Digital Closet.
