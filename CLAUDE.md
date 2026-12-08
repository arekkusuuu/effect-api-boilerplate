# effect-api — guide d'architecture pour les agents IA

API REST en **Effect v4** (`effect@4`, `@effect/platform-node`) avec **Drizzle 1.0** (`drizzle-orm/effect-postgres`) sur Postgres, organisée en **architecture hexagonale** (ports & adapters), un dossier par module métier. Node 24 exécute le TypeScript directement (aucun build). Les commentaires et messages du code sont en français, les identifiants en anglais.

Avant d'écrire du code, lis un module existant de bout en bout (`src/posts/` pour un CRUD, `src/auth/` pour la vérification des tokens Logto, `src/users/` pour un adapter HTTP externe) et **copie ses patterns**. Ne réinvente pas une structure.

## Commandes

Gestionnaire de paquets : **pnpm** (npm est refusé par `devEngines`). Outils via **mise** (`mise.toml`).

Premier lancement après un clone : `mise run setup` (crée `.env` depuis `.env.example`, installe, démarre Postgres + Logto, migre). Puis configurer Logto (voir *Authentification*), `mise run dev` et la doc sur http://localhost:3000/api/docs.

```bash
mise run setup                        # premier lancement (voir ci-dessus)
mise run dev                          # docker compose up, pnpm dev (watch, lit .env), puis compose down
mise run generate --name <nom>        # = pnpm db:generate : génère une migration SQL dans ./drizzle
mise run migrate                      # = compose up + pnpm db:migrate : applique les migrations
mise run studio                       # = pnpm db:studio : Drizzle Studio
mise run check                        # lint + format:check + typecheck + test (comme la CI)
pnpm test                             # vitest (tests de use cases avec adapters en mémoire)
pnpm typecheck                        # effect-tsgo tsc --noEmit
pnpm lint                             # oxlint (no-cycle, filename-case, consistent-type-imports, no-explicit-any, no-console, eqeqeq)
pnpm format                           # oxfmt src   (format:check pour vérifier)
```

Avant de considérer une tâche finie : `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test` doivent passer.
Configuration (`.env`, lue par `AppConfig`) : `PORT` (défaut 3000), `DATABASE_URL`, `LOGTO_ENDPOINT` (sans slash final), `API_AUDIENCE` (identifiant de la ressource API dans Logto), `LOGTO_M2M_CLIENT_ID` / `LOGTO_M2M_CLIENT_SECRET` (application Machine-to-machine pour la Management API ; `replace-me` tant que Logto n'est pas configuré, seules les routes `/users` échouent alors). `docker compose` lance aussi Logto : OIDC sur :3001, console d'admin sur :3002.

## Structure

```
src/
  main.ts                 # point d'entrée : Layer.launch(AppLayer)
  migrate.ts              # applique les migrations Drizzle
  app.layer.ts            # composition finale : routes, doc Scalar, serveur HTTP, base, config
  _shared/                # transverse, sans logique métier
    config/app.config.ts        # AppConfig (port, databaseUrl et jwtSecret en Redacted)
    database/                   # Database (service), DatabaseLive, sql.errors.ts (isUniqueViolation)
    http/api.ts                 # Api : HttpApi racine, assemble les groupes + badges Scalar
  <module>/               # auth, users, posts (un module = un sous-domaine métier)
    domain/                     # <nom>.entity.ts, <nom>.errors.ts (aucune dépendance technique)
    application/
      ports/                    # interfaces (Context.Service) que l'infra doit implémenter
      use-cases/                # un fichier par cas d'usage : <verbe>-<nom>.use-case.ts
    infrastructure/             # adapters : tout ce qui touche au monde extérieur
      database/                 # <nom>.table.ts + drizzle-<nom>.repository.ts
      http/                     # <module>.api.ts (contrat), <module>.handlers.ts (branchement)
        dtos/requests/          # <verbe>-<nom>.dto.ts (payloads)
        dtos/responses/         # get-<nom>.dto.ts (réponses)
      security/                 # ex. vérificateur JWT (jose)
      logto/                    # client de la Management API Logto
    <module>.layer.ts           # composition du module : <Module>PortsLive + <Module>Live
    <module>.test.ts            # tests des use cases avec adapters en mémoire
```

## Règle de dépendance (hexagonale)

Les flèches vont toujours vers l'intérieur :

```
infrastructure  →  application  →  domain
```

- `domain/` n'importe que `effect` (Schema) et le domain d'autres modules si une entité en référence une autre (ex. `authorId: UserId`).
- `application/` (use cases + ports) importe le domain et les ports. **Jamais** Drizzle, HTTP, les DTOs, `jose`, ni rien de `infrastructure/`.
- `infrastructure/` implémente les ports et expose l'HTTP. C'est le seul endroit qui connaît Drizzle, HTTP, jose, Logto.
- Un module ne dépend d'un autre qu'à travers son **domain**, ses **ports** ou son **service de module** (ex. `posts` utilise `AuthUser` du domain d'`auth` et `UserId` de `users`). Pas d'import des tables ou adapters d'un autre module, sauf pour la composition (`*.layer.ts`).
- Pas de cycles d'import (`import/no-cycle`).

Changer d'ORM ou de BDD = ne réécrire que `infrastructure/database/` et le layer. Si tu dois toucher `domain/` ou `application/` pour ça, la frontière est mal placée.

## Conventions de code

- Imports internes via l'alias **`#src/...` avec l'extension `.ts`** : `import { Post } from "#src/posts/domain/post.entity.ts"`. Jamais de chemins relatifs.
- Imports de types : `import type { X }` / `type X` inline. Dans les ports, `Effect` et `Option` ne servent que de types → `import { Context, type Effect } from "effect"`.
- Noms de fichiers en **kebab-case** avec suffixes : `*.entity.ts`, `*.errors.ts`, `*.repository.ts` (port) / `drizzle-*.repository.ts` (adapter), `*.use-case.ts`, `*.dto.ts`, `*.api.ts`, `*.handlers.ts`, `*.layer.ts`, `*.table.ts`, `*.test.ts`.
- Pas de `any`, pas de `console.*` (utiliser `Effect.log*`), `===` uniquement.
- Services : `class X extends Context.Service<X, Shape>()("<module>/X") {}`.
- Fonctions Effect : `Effect.fn("nomDuSpan")(function* (...) { ... })` pour les use cases, méthodes d'adapter et handlers (span de tracing). `Effect.gen` pour les blocs sans paramètres (construction de layers, de groupes de handlers).
- Échouer dans un générateur : `return yield* new XError({...})` (une `TaggedError` est déjà un Effect qui échoue ; le `return` garde le narrowing TypeScript).
- Secrets (tokens, `DATABASE_URL`, `LOGTO_M2M_CLIENT_SECRET`) : toujours `Redacted`. Ne jamais les logger ni les renvoyer.
- Commentaires : seulement le _pourquoi_ non évident, en français, une ligne.

## Domain

`domain/<nom>.entity.ts` : une `Schema.Class` par entité, identifiants brandés, types d'entrée dérivés de l'entité.

```ts
export const PostId = Schema.String.check(Schema.isUUID()).pipe(Schema.brand("PostId"));
export type PostId = typeof PostId.Type;

export class Post extends Schema.Class<Post>("Post")({
  id: PostId,
  authorId: UserId,
  title: Schema.String.check(Schema.isTrimmed(), Schema.isMinLength(1), Schema.isMaxLength(120)),
  createdAt: Schema.DateTimeUtc,
  updatedAt: Schema.DateTimeUtc,
}) {}

export type CreatePost = Pick<Post, "title" | "content">;
export type UpdatePost = Partial<CreatePost>;
```

- Les identifiants sont des **types brandés** (`UserId`, `PostId`) : on ne mélange pas deux UUID.
- La validation (longueurs, regex) vit dans les champs de l'entité. Les DTOs la réutilisent (`Post.fields.title`), ils ne la redéfinissent jamais.
- Le client ne fournit jamais `id`, `role`, `createdAt`, `updatedAt` ni un identifiant d'acteur.
- Dates : `Schema.DateTimeUtc` côté domain ; l'adapter convertit avec `DateTime.fromDateUnsafe(row.createdAt)`.

Erreurs métier dans `domain/<nom>.errors.ts` : le statut HTTP est porté par l'erreur, c'est ce qui la mappe dans le contrat HTTP.

```ts
export class PostNotFoundError extends Schema.TaggedError<PostNotFoundError>()(
  "PostNotFoundError",
  { message: Schema.String },
  { httpApiStatus: 404 },
) {}
```

Convention : suffixe `Error`, tag identique au nom de classe, champ `message`. Statuts : 401 `UnauthorizedError`, 403 `ForbiddenError`, 404 `<X>NotFoundError`, 409 `<X>TakenError`.

## Application : ports, use cases, services

**Port** = un `Context.Service` dont la forme est une interface d'`Effect`, avec uniquement des types du domain.

```ts
export class PostRepository extends Context.Service<
  PostRepository,
  {
    readonly findAll: () => Effect.Effect<Post[]>;
    readonly findById: (id: PostId) => Effect.Effect<Option.Option<Post>>;
    readonly create: (authorId: UserId, data: CreatePost) => Effect.Effect<Post>;
    readonly update: (id: PostId, data: UpdatePost) => Effect.Effect<Post, PostNotFoundError>;
    readonly delete: (id: PostId) => Effect.Effect<void, PostNotFoundError>;
  }
>()("posts/PostRepository") {}
```

- Lecture par id : `Option` (`PostRepository.findById`), c'est le use case qui transforme l'absence en erreur.
- Écriture sur un id inexistant (`update`) : le port échoue avec `<X>NotFoundError` (l'`UPDATE ... RETURNING` ne renvoie aucune ligne).
- Le canal d'erreur ne contient que des **erreurs métier récupérables**. Les pannes techniques sont des défauts (voir Infrastructure).

**Use case** = une fonction par fichier `application/use-cases/<verbe>-<nom>.use-case.ts`, qui récupère ses ports par `yield*` :

```ts
export const updatePost = Effect.fn("updatePost")(function* (
  actor: AuthUser,
  id: PostId,
  data: UpdatePost,
) {
  yield* getEditablePost(actor, id);
  const postRepository = yield* PostRepository;
  return yield* postRepository.update(id, data);
});
```

- C'est ici que vivent les **règles métier**. Une règle d'autorisation qui dépend de la ressource (« l'owner ou un admin ») va dans le use case, avec l'acteur en paramètre explicite (`updatePost(actor, id, data)` : l'auteur ou un admin, voir `get-editable-post.use-case.ts`) : le use case ne connaît ni HTTP ni `CurrentUser`. Une règle qui ne dépend que du rôle passe par le middleware `AdminAuth`.
- Réutiliser les use cases entre eux plutôt que de dupliquer une règle. Les dépendances de l'appelé s'ajoutent au `R` de l'appelant.
- Le type de retour d'un use case expose ses dépendances (`R`) et ses erreurs (`E`) : le compilateur sert de vérificateur.

**Service de module** = l'API publique d'un module pour les **autres** modules (ex. un `UserService` consommé par `posts`). Les use cases restent les points d'entrée des routes du module lui-même.

- Un use case est une simple fonction : ses dépendances sont dans son `R`, c'est l'appelant qui les fournit. Un service est injectable : un contrat (`Context.Service`, dans `application/<nom>.service.ts`) dont l'implémentation est un **`static readonly layer = Layer.effect(...)`** dans la classe (convention Effect), qui capture ses dépendances **à la construction** (`yield* UserDirectory` dans le layer). Ses méthodes ont donc `R = never` : le consommateur ne voit jamais le repo.

  ```ts
  export class UserService extends Context.Service<UserService, {
    readonly getById: (id: UserId) => Effect.Effect<User, UserNotFoundError>;
  }>()("users/UserService") {
    static readonly layer = Layer.effect(
      UserService,
      Effect.gen(function* () {
        const users = yield* UserDirectory;
        return UserService.of({ getById: ... });
      }),
    );
  }
  ```

- Le `static layer` n'est permis que si l'implémentation n'utilise que des ports ou d'autres services (`application/`). Un adapter (Drizzle, jose, Logto) reste un `Layer.effect` séparé dans `infrastructure/`, sinon le port importerait l'infra.
- Le service ne duplique pas la logique : il appelle les use cases du module. Il n'expose que les méthodes dont un autre module a réellement besoin.
- Pas de service préventif : à créer le jour où un autre module en a besoin. D'ici là, un use case peut réclamer directement le port d'un autre module.

## Infrastructure

### Base de données (adapter Drizzle)

- Table : `infrastructure/database/<nom>.table.ts`, `drizzle-orm/pg-core`, colonnes `snake_case` en base (`timestamp("created_at", ...)`). Exporter aussi `type XRow = typeof xTable.$inferSelect`. drizzle-kit lit directement le glob `./src/**/database/*.table.ts` : rien à réexporter.
- Dates en `timestamp(..., { withTimezone: true })`. `createdAt` : `.notNull().defaultNow()`. `updatedAt` : `.notNull().defaultNow().$onUpdate(() => new Date())` (mis à jour par Drizzle à chaque `update`, pas par Postgres).
- Contraintes d'unicité nommées et exportées en constante : `.unique(POSTS_SLUG_UNIQUE_CONSTRAINT)`.
- Adapter : `drizzle-<nom>.repository.ts` exporte `Drizzle<Nom>RepositoryLive = Layer.effect(Port, Effect.gen(...))`. Il récupère `Database` une fois, définit chaque méthode avec `Effect.fn("<Port>.<methode>")`, et retourne `Port.of({ ... })` (jamais `new Port(...)`).
- Une fonction `toX(row): X` convertit ligne → entité avec `new X({...})` et les `XId.make(...)`. Jamais d'objet littéral à la place d'une `Schema.Class`.
- **Erreurs** : les pannes SQL inattendues deviennent des défauts avec `Effect.orDie` (→ 500). Une erreur SQL qui a un sens métier est traduite en erreur du domain :

  ```ts
  .pipe(
    Effect.catchTag("EffectDrizzleQueryError", (error) =>
      isUniqueViolation(error, POSTS_SLUG_UNIQUE_CONSTRAINT)
        ? Effect.fail(new PostSlugTakenError({ message: "Slug is already taken" }))
        : Effect.die(error),
    ),
  )
  ```

- `INSERT ... RETURNING` sans ligne : `Effect.die` (impossible). `UPDATE ... RETURNING` sans ligne : `<X>NotFoundError`.

### HTTP : DTOs

Les DTOs sont des `Schema.Class` construites à partir des champs de l'entité, pour garder une seule source de vérité :

```ts
// dtos/requests/create-post.dto.ts
export class CreatePostDto extends Schema.Class<CreatePostDto>("CreatePostDto")({
  title: Post.fields.title.annotate({ examples: ["Hello world"] }),
  content: Post.fields.content.annotate({ examples: ["My first post."] }),
}) {}

// dtos/requests/update-post.dto.ts : tous les champs du create, optionnels
export class UpdatePostDto extends Schema.Class<UpdatePostDto>("UpdatePostDto")(
  CreatePostDto.mapFields(Struct.map(Schema.optionalKey)).fields,
) {}

// dtos/responses/get-post.dto.ts : uniquement les champs exposés
export class GetPostDto extends Schema.Class<GetPostDto>("GetPostDto")({
  id: Post.fields.id,
  title: Post.fields.title,
}) {}
```

- `Schema.optionalKey` (et non `Schema.optional`) : avec `exactOptionalPropertyTypes`, il correspond à `Partial<CreateX>`.
- Les identifiants restent brandés dans les DTOs : au runtime c'est un string, et le décodage d'un param donne directement un `XId`.
- Un champ de classe TypeScript (`id: PostId;`) ne fait **pas** partie du schéma. Pour étendre : `Base.extend<Self>("Nom")({...})`.
- `Schema.Redacted(Password)` pour un mot de passe en entrée.

### HTTP : contrat (`<module>.api.ts`)

```ts
export class PostsApi extends HttpApiGroup.make("posts")
  .add(
    HttpApiEndpoint.get("findAll", "/", {
      success: Schema.Array(GetPostDto),
    }).annotate(OpenApi.Summary, "Get all posts, newest first"),
    HttpApiEndpoint.patch("update", "/:id", {
      params: { id: PostId },
      payload: UpdatePostDto,
      success: GetPostDto,
      error: [PostNotFoundError, ForbiddenError],
    })
      .middleware(Auth)
      .annotate(OpenApi.Summary, "Update a post (author or admin)"),
  )
  .prefix("/posts") {}
```

- L'identifiant du groupe (`"posts"`) est une clé de code (minuscule) : il doit correspondre à `HttpApiBuilder.group(Api, "posts", ...)` et sert aux `operationId` (`posts.update`) utilisés par les badges Scalar.
- Chaque endpoint a un `OpenApi.Summary`. L'id de ressource va dans l'URL (`params`), jamais dans le body.
- **Middleware par endpoint** (`.middleware(Auth | AdminAuth | OptionalAuth)` sur l'endpoint). Un `.middleware()` sur le groupe ne s'applique qu'aux endpoints ajoutés **avant** lui.
- `error: [...]` liste les erreurs renvoyées par le use case. Les erreurs des middlewares (`UnauthorizedError`, `ForbiddenError` d'`AdminAuth`) sont déclarées par le middleware et ajoutées automatiquement : ne pas les répéter. Une erreur non déclarée = erreur de compilation dans `handleAll`.
- Le groupe est ajouté à la racine dans `_shared/http/api.ts` (`.add(UsersApi).add(PostsApi)`).

### HTTP : handlers (`<module>.handlers.ts`)

Branchent le contrat sur les use cases et **ne contiennent aucune logique métier** :

```ts
const toGetPostDto = (post: Post) => new GetPostDto(post);

export const PostsHandlersLive = HttpApiBuilder.group(Api, "posts", (handlers) =>
  Effect.gen(function* () {
    const ports = yield* Effect.context<PostRepository>(); // capturés UNE fois
    const run = Effect.provideContext(ports);

    return handlers.handleAll({
      findAll: Effect.fn("posts.findAll")(function* () {
        const posts = yield* run(getPosts());
        return posts.map(toGetPostDto);
      }),
      update: Effect.fn("posts.update")(function* ({ params: { id }, payload }) {
        const actor = yield* CurrentUser;
        return toGetPostDto(yield* run(updatePost(actor, id, payload)));
      }),
    });
  }),
);
```

- Pourquoi `Effect.context` + `provideContext` : un service réclamé dans un handler devient un besoin **par requête** (`HttpRouter.Request.From<"Requires", R>`), que `Layer.provide` ne satisfait pas. On capture donc les ports à la construction du groupe. Ajouter un port à `Effect.context<A | B>()` est sans risque pour les use cases qui ne s'en servent pas.
- Un handler est une fonction `(request) => Effect` : toujours `Effect.fn("<module>.<endpoint>")`, jamais un `Effect.gen` nu.
- L'acteur vient de `yield* CurrentUser` (ou `MaybeCurrentUser`), fourni par le middleware, puis passé au use case.

### Authentification

- L'API est un *resource server* : inscription, login, mots de passe et refresh tokens sont gérés par **Logto** (self-host), pas par l'API. Elle ne fait que vérifier le JWT Bearer.
- `JoseTokenVerifierLive` (port `TokenVerifier`) vérifie la signature via le JWKS de Logto (mis en cache par jose, rechargé sur un `kid` inconnu), `iss` (`$LOGTO_ENDPOINT/oidc`) et `aud` (`API_AUDIENCE`). Token invalide → 401 ; Logto injoignable → défaut (500).
- Le token donne un `AuthUser` : `id` = le `sub` (`UserId`, chaîne opaque, **pas un UUID**) et `role` = `"admin"` si le `scope` contient la permission `admin`, sinon `"user"`. Aucune table `users` locale : `posts.author_id` est un `text` sans clé étrangère.
- Middlewares (`auth/infrastructure/http/authentication.middleware.ts`) :
  - `Auth` : utilisateur connecté, fournit `CurrentUser` (401 sinon).
  - `AdminAuth` : connecté **et** `role === "admin"`, fournit `CurrentUser` (401 / 403). Vérifie le token lui-même : à utiliser seul, pas en plus d'`Auth`.
  - `OptionalAuth` : fournit `MaybeCurrentUser` (`Option<AuthUser>`) ; sans token → anonyme, token invalide → 401.
- Profil : le port `UserDirectory` (module `users`) est implémenté par `LogtoUserDirectoryLive`, qui appelle la Management API avec un token M2M mis en cache 50 min. Les `customData` sont typées par `UserCustomData` (`users/domain/user.entity.ts`) : pour ajouter un champ, ne toucher que ce schéma. `/users/me` n'a pas d'`:id` : chacun ne voit et ne modifie que son profil.
- Configurer Logto en dev (console http://localhost:3002, compte admin créé à la première visite) :
  1. *API resources* → créer une ressource d'identifiant `http://localhost:3000/api` (= `API_AUDIENCE`) avec une permission `admin`.
  2. *Roles* → créer un rôle utilisateur `admin` portant cette permission, l'assigner aux comptes admin.
  3. *Applications* → créer une application *Machine-to-machine* avec le rôle « Logto Management API access », copier son id et son secret dans `LOGTO_M2M_CLIENT_ID` / `LOGTO_M2M_CLIENT_SECRET`.
  4. Le front (SPA, mobile…) demande un token pour la ressource `API_AUDIENCE` avec le scope `admin` si besoin ; Logto ne l'inclut que si l'utilisateur a la permission.
- Tester sans front : une application M2M avec un rôle machine portant `admin` obtient un token par `POST $LOGTO_ENDPOINT/oidc/token` (`grant_type=client_credentials`, `resource=$API_AUDIENCE`, `scope=admin`, Basic auth id/secret). Son `sub` est l'id de l'application : les routes `posts` marchent, `/users/me` renvoie 404.

### Layers (composition)

```ts
// <module>.layer.ts
export const PostsPortsLive = Layer.mergeAll(DrizzlePostRepositoryLive);
export const PostsLive = PostsHandlersLive.pipe(Layer.provide(PostsPortsLive));
```

- `<Module>PortsLive` regroupe les adapters du module ; c'est lui qu'un autre module réutilise (ex. `UsersPortsLive` = `LogtoUserDirectoryLive` + `FetchHttpClient.layer`).
- Un service de module est exporté **avec ses dépendances déjà fournies** dans `<module>.layer.ts` (`UserServiceLive = UserService.layer.pipe(Layer.provide(UsersPortsLive))`), jamais dans la classe du service (elle est dans `application/` et ne doit pas connaître les adapters), fourni là où il est consommé (`PostsPortsLive = Layer.mergeAll(..., UserServiceLive)`) et ajouté à l'`Effect.context<...>()` du handler. Toujours réutiliser la **même constante** : Effect mémoïse les layers par référence.
- `auth.layer.ts` n'a pas de routes : il exporte seulement `AuthMiddlewareLive` (`Auth`, `AdminAuth`, `OptionalAuth`, partagés par tous les modules).
- `app.layer.ts` : `HttpApiBuilder.layer(Api)` ← `Layer.provide([UsersLive, PostsLive])` ← `Layer.provide([AuthMiddlewareLive, layerProblemDetails])`, + `HttpApiScalar` sur `/api/docs`, puis serveur HTTP, `DatabaseLive`, `AppConfig.layer`.
- `A.pipe(Layer.provide(B))` fournit B **à** A. Un `R` non vide dans `AppLayer` = un layer oublié ; le typecheck le signale (dans `main.ts`).

### Documentation (Scalar)

- `/api/docs` (Scalar) et `/api/docs/openapi.json`. Le bloc *Authentication* (section Introduction) présélectionne le schéma `bearer` : le JWT saisi sert à tous les « Test Request ».
- `_shared/http/api.ts` ajoute un badge (`Auth`, `Admin`, `Optional auth`) à chaque route d'après ses middlewares. Un nouveau middleware d'auth doit y être ajouté.

## Ajouter une feature (checklist)

1. **Domain** : `domain/<nom>.entity.ts` (`XId` brandé, `X` en `Schema.Class`, `CreateX = Omit<X, ...>`), `domain/<nom>.errors.ts` (erreurs taguées, `message`, `httpApiStatus`).
2. **Port** : `application/ports/<nom>.repository.ts` (`Context.Service`, clé `"<module>/XRepository"`).
3. **Use cases** : un fichier par action, `Effect.fn`, acteur en paramètre si la règle en dépend.
4. **Test** (`<module>.test.ts`) : adapter en mémoire (`Layer.effect(Port, Effect.sync(() => { const store = new Map(); return Port.of({...}) }))`) et `it.effect` de `@effect/vitest` (voir `posts.test.ts`). Tester les chemins nominaux **et** chaque erreur métier (`Effect.flip` puis `expect(error._tag)`).
5. **Table + adapter** : `infrastructure/database/<nom>.table.ts`, `drizzle-<nom>.repository.ts`, puis `mise run generate --name add_<nom>` et `mise run migrate`. Relire le SQL généré avant de l'appliquer (colonne `NOT NULL` sans défaut sur une table non vide = migration qui échoue).
6. **HTTP** : DTOs (`dtos/requests`, `dtos/responses`), `<module>.api.ts` (Summary, erreurs, middleware), `<module>.handlers.ts` ; ajouter le groupe dans `_shared/http/api.ts`.
7. **Layer** : `<module>.layer.ts`, puis ajout dans `Layer.provide([...])` de `app.layer.ts`.
8. **Vérifier** : `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test`, puis `mise run dev` et rejouer les cas (Scalar ou `curl`) : succès, 400 (validation), 401 (sans token), 403 (pas admin), 404, 409 si applicable.

## À ne pas faire

- Logique métier dans un handler HTTP ou dans un adapter Drizzle.
- Importer Drizzle, `node:*`, `jose`, HTTP ou un DTO depuis `domain/` ou `application/`.
- Lire un champ d'identité (owner, auteur, rôle) dans le corps de la requête ; il vient de `CurrentUser`.
- Redéfinir dans un DTO une validation qui existe dans l'entité.
- Renvoyer une erreur SQL brute au client ; utiliser `Effect.orDie` ou la traduire en erreur du domain.
- Mettre un `.middleware()` de groupe en croyant qu'il protège les endpoints ajoutés après.
- `return Effect.fail(...)` dans un générateur (renvoie l'Effect comme succès) : `return yield* new XError(...)`.
- Modifier une migration déjà appliquée : en générer une nouvelle.
- Créer une `Schema.Class` à partir d'un objet littéral ; utiliser `new Classe({...})`.

## CI

- `.github/workflows/ci.yml` : lint, format, typecheck, tests (push sur `main` et PR).
- `.github/workflows/docker.yml` : build de l'image Docker poussée sur `ghcr.io/<repo>`. Désactivé (lancement manuel uniquement) pour ne pas publier d'images inutiles. Pour l'activer, ajouter dans `on:` :

  ```yaml
  push:
    branches: [main]
    tags: ["v*"]
  ```

## Production

`Dockerfile` à la racine (Node 24, migrations puis démarrage, healthcheck sur `/api/docs`). Avant la mise en prod : passer `includeDetails` à `false` dans `layerProblemDetails` (`app.layer.ts`), protéger ou retirer `/api/docs`, placer l'API derrière un reverse proxy HTTPS (le Bearer circule en clair sans TLS) et passer `LOGTO_ENDPOINT` en HTTPS.
