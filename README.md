# Ledger mobile update

Copy `public/` and `src/components/MobileNav.svelte` into the project.
If you already have a web manifest (or use vite-plugin-pwa), put these icon entries in it instead of adding a second one.

## index.html (inside <head>; replace any existing viewport tag)

    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <link rel="manifest" href="/manifest.webmanifest">
    <link rel="apple-touch-icon" href="/icons/icon-180.png">
    <link rel="icon" type="image/png" sizes="32x32" href="/icons/icon-32.png">
    <meta name="theme-color" content="#f3ead7">

## App.svelte (adapt names to yours)

    import MobileNav from './components/MobileNav.svelte';

    <MobileNav items={views} current={view} on:navigate={(e) => (view = e.detail)} />

`views` is `[{ id, label }, ...]`. Hide your existing nav on small screens:

    @media (max-width: 720px) { .your-nav { display: none; } }

## Seeing the new icon
Remove the old home screen shortcut and add it again; phones cache icons.
