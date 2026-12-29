# joanribaltaweb

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VSCode](https://code.visualstudio.com/) + [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm run setup
```

El repositori té dues parts:

- `src/`: aplicació Vue (login, àrea privada, àlbum).
- `landing/`: pàgina principal i privacitat, fetes amb Astro (cal Node 22.12 o superior).

### Compile and Hot-Reload for Development

```sh
npm run dev          # aplicació, http://localhost:5173
npm run dev:landing  # pàgina principal, http://localhost:4321
```

### Compile and Minify for Production

```sh
npm run build
```

Uneix les dues parts a `dist/`, que és el que es puja al servidor (inclòs el `.htaccess`).
