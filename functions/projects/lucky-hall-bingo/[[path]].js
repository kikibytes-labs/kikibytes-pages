// Both Pages Functions and the Workers static-assets configuration use this route.
const route = '/projects/lucky-hall-bingo/';
const about = new URL('https://luckyhallbingo.com/about/');
const images = /^\/(?:brand|about\/(?:art|assets))\/[a-zA-Z0-9_/-]+\.webp$/;
const hallThumb = /^\/about\/assets\/projects\/lucky-hall\/(circus-carnival|pirate-ship|icy-tundra|retro-vegas|royal-riches)\.webp$/;
const tags = new Set('section article div h1 h2 h3 h4 p a img span b i small strong em ul ol li details summary br svg path circle ellipse'.split(' '));
const attributes = new Set('class id aria-label aria-labelledby aria-hidden aria-disabled alt width height loading decoding fetchpriority data-text data-hall open viewbox d cx cy r rx ry fill stroke stroke-width'.split(' '));

async function gameFile(path, type) {
  // Never forward a visitor's request, cookies, query string or credentials.
  const response = await fetch(new URL(path, about).href, {
    redirect: 'manual',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok || response.headers.get('content-type')?.split(';')[0] !== type) {
    throw new Error('Unexpected Lucky Hall response');
  }
  return response;
}

function gameUrl(value, image) {
  const url = new URL(value.replaceAll('&amp;', '&'), about);
  if (url.protocol !== 'https:' || url.username || url.password) return null;
  if (image) {
    return url.origin === about.origin && images.test(url.pathname)
      ? route + 'media' + url.pathname : null;
  }
  if (url.origin === 'https://www.kikibytes.com' && url.pathname === '/') return '/';
  if ([about.origin, 'https://play.google.com', 'https://apps.apple.com'].includes(url.origin)) {
    return url.href;
  }
  return null;
}

function escapeAttribute(value) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

// Reconstruct only the published main element. Scripts, analytics, forms,
// embedded documents and any game navigation outside main stay on the game site.
async function gameContent(response) {
  let result = '';
  let headings = 0;
  let inside = false;
  let thumbnail;
  let mainClass = '';
  await new HTMLRewriter()
    .on('main', {
      element(element) {
        inside = true;
        mainClass = escapeAttribute(element.getAttribute('class') || '');
        element.onEndTag(() => { inside = false; });
      },
      text(chunk) {
        if (inside) result += chunk.text.replaceAll('<', '&lt;');
      },
    })
    .on('main .feature-card img', {
      element(element) { element.setAttribute('loading', 'lazy'); },
    })
    .on('main .hall-picker summary img', {
      element(element) {
        // Full paintings stay in the expandable views. Match only familiar
        // filenames and keep the ordinary URL check below for every image.
        const source = new URL(element.getAttribute('src'), about);
        thumbnail = hallThumb.exec(source.pathname)?.[1];
        if (!thumbnail) return;
        element.setAttribute('width', '288');
        element.setAttribute('height', '162');
        element.setAttribute('fetchpriority', 'low');
      },
    })
    .on('main *', {
      element(element) {
        const tag = element.tagName;
        if (!tags.has(tag)) throw new Error('Unsupported element in Lucky Hall content');
        if (tag === 'h1') headings++;
        result += '<' + tag;
        for (const [name, raw] of element.attributes) {
          let value = raw;
          if (tag === 'a' && name === 'href') value = gameUrl(raw, false);
          else if ((tag === 'img' && name === 'src') ||
              (tag === 'details' && (name === 'data-card-src' || name === 'data-ball-src'))) {
            value = gameUrl(raw, true);
            if (value && thumbnail) value = '/assets/projects/lucky-hall/' + thumbnail + '-thumb.webp';
          }
          else if (!attributes.has(name)) {
            // Preserve the two exclusive pickers and the sample card announcement.
            const pickerGroup = tag === 'details' && name === 'name' && (raw === 'hall' || raw === 'dauber');
            const cardStatus = tag === 'strong' && name === 'role' && raw === 'status';
            if (!pickerGroup && !cardStatus) continue;
          }
          if (value == null) throw new Error('Unsupported Lucky Hall destination');
          result += ' ' + (name === 'viewbox' ? 'viewBox' : name) + '="' + escapeAttribute(value) + '"';
        }
        thumbnail = null;
        if (tag === 'a') result += ' rel="noreferrer"';
        result += '>';
        if (tag !== 'img' && tag !== 'br') {
          element.onEndTag(() => { result += '</' + tag + '>'; });
        }
      },
    })
    .transform(response).text();

  // Music is bundled with the studio shell. Wait for the matching hall lineup.
  if (headings !== 1 || inside || !mainClass.split(/\s+/).includes('hall-guide') ||
      !result.includes('class="lucky-bottle"') || !result.includes('class="hall-name"') ||
      !result.includes('data-hall="royal-riches"') || !result.includes('data-card-src=') ||
      !result.includes('class="call-slot"')) {
    throw new Error('Incompatible Lucky Hall content');
  }
  return '<div class="game-content' + (mainClass ? ' ' + mainClass : '') + '">' + result + '</div>';
}

// The game lives in its own CSS tree. The host document owns the fixed
// background, font registration, header and footer on both mobile and desktop.
function gameStyles(styles) {
  return styles
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@font-face\s*\{[^}]*\}/g, '')
    .replace(/body::(?:before|after)\s*\{[^}]*\}/g, '')
    .replace(/\bbody\s*\{([^}]*)\}/g, (_, rules) =>
      '.about-page {' + rules.replace(/(?:min-height|background)\s*:[^;]+;/g, '') + '}')
    .replaceAll(':root', ':host')
    .replace(/\bmain(?=[\s.{:>])/g, '.game-content')
    .replace(/url\(["']?([^"')]+)["']?\)/g, (_, src) => {
      const path = gameUrl(src, true);
      if (!path) throw new Error('Unexpected game asset');
      return 'url("' + path + '")';
    }) + '\n' + [
      ':host { display: block; line-height: normal; color-scheme: light; }',
      'img { max-width: 100%; }',
      '.faq-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr)); }',
      ':focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }',
      '@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }',
    ].join('\n');
}

async function serve(request, assets) {
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith(route) || !['GET', 'HEAD'].includes(request.method)) {
    return assets.fetch(request);
  }
  const part = pathname.slice(route.length);
  if (part.startsWith('media/')) {
    const path = part.slice('media'.length);
    if (!images.test(path)) return new Response(null, { status: 404 });
    try {
      const image = await gameFile(path, 'image/webp');
      return new Response(request.method === 'HEAD' ? null : image.body, { headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      } });
    } catch {
      const fallback = path === '/brand/luckyhall-logo-v2.webp'
        ? '/assets/projects/lucky-hall/logo.webp'
        : path.replace(/^\/about\/assets\/projects\/lucky-hall\//, '/assets/projects/lucky-hall/');
      if (fallback === path) return new Response(null, { status: 404 });
      return assets.fetch(new URL(fallback, request.url).href, { method: request.method });
    }
  }
  if (part && part !== 'about.css') return assets.fetch(request);
  const shell = await assets.fetch(new URL(pathname, request.url).href);
  if (!shell.ok) return shell;
  try {
    let body;
    if (part === 'about.css') {
      const styles = await Promise.all(['/legal/legal-doc-page.css', 'about.css'].map(async path =>
        (await gameFile(path, 'text/css')).text()));
      // A studio release can precede the corresponding game release.
      // Keep the interactive fallback and its styles together in that window.
      if (!styles[1].includes('.hall-guide') || !styles[1].includes('.window-sky') ||
          !styles[1].includes('.hall-name b') || !styles[1].includes('.card-frame') ||
          !styles[1].includes('.call-slot')) {
        throw new Error('Incompatible Lucky Hall styles');
      }
      body = gameStyles(styles.join('\n'));
    } else {
      const content = await gameContent(await gameFile(about, 'text/html'));
      body = new HTMLRewriter()
        .on('.game-content', { element: element => element.replace(content, { html: true }) })
        .transform(shell).body;
    }
    const headers = new Headers(shell.headers);
    for (const key of ['etag', 'last-modified', 'content-length', 'content-encoding']) headers.delete(key);
    headers.set('Cache-Control', 'public, max-age=60, must-revalidate');
    return new Response(request.method === 'HEAD' ? null : body, { headers });
  } catch (error) {
    console.warn('Lucky Hall About fallback', error.message);
    return request.method === 'HEAD' ? new Response(null, shell) : shell;
  }
}

export function onRequest({ request, env }) {
  return serve(request, env.ASSETS);
}

export default {
  fetch(request, env) {
    return serve(request, env.ASSETS);
  },
};
