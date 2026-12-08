import { describe, it, expect } from 'vitest'
import { NavegadorApp } from './navegadorApp'

// User agents de verdad (la forma, con versiones de fines de 2026). Lo que importa de
// cada uno es la marca que agrega la app, y que los navegadores de verdad no traigan
// ninguna: un falso positivo le diría a alguien que ya está en Safari que se vaya a Safari.
const UA = {
  instagramIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone14,5; iOS 18_1; es_AR; es; scale=3.00; 1170x2532; 657321254)',
  instagramAndroid:
    'Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.107 Mobile Safari/537.36 Instagram 357.0.0.25.101 Android (34/14; 450dpi; 1080x2340; samsung; SM-A546E; a54x; s5e8835; es_US; 657321260)',
  threadsIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Barcelona 357.0.0.20.98 (iPhone14,5; iOS 18_1; es_AR; es; scale=3.00; 1170x2532; 657100001)',
  facebookIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.40.107;FBBV/663456789;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBID/phone;FBLC/es_LA;FBOP/5;FBRV/0]',
  facebookAndroid:
    'Mozilla/5.0 (Linux; Android 14; moto g54 5G Build/U1TDS34.94-12-7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.107 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.40.107;]',
  messengerIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/485.0.0.39.108;FBBV/660000000;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBCR/;FBID/phone;FBLC/es_LA;FBOP/5]',
  messengerAndroid:
    'Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.6723.107 Mobile Safari/537.36 [FB_IAB/Orca-Android;FBAV/485.0.0.39.108;]',
  tiktokIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_37.4.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/es Region/AR isDarkMode/0 WKWebView/1 RevealType/Dialog BytedanceWebview/d8a21c6',
  linkedinIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30.2120',
  safariIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  chromeIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  samsungAndroid:
    'Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  chromeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
}

describe('NavegadorApp · reconocer el navegador de una app', () => {
  it.each([
    ['instagramIos', 'instagram', false],
    ['instagramAndroid', 'instagram', true],
    ['threadsIos', 'threads', false],
    ['facebookIos', 'facebook', false],
    ['facebookAndroid', 'facebook', true],
    // Messenger también dice FBAN / FB_IAB: tiene que ganarle a Facebook
    ['messengerIos', 'messenger', false],
    ['messengerAndroid', 'messenger', true],
    ['tiktokIos', 'tiktok', false],
    ['linkedinIos', 'linkedin', false],
  ] as const)('%s → %s', (cual, app, android) => {
    expect(NavegadorApp.detectar(UA[cual])).toMatchObject({ app, android })
  })

  it.each(['safariIos', 'chromeIos', 'chromeAndroid', 'samsungAndroid', 'chromeWindows'] as const)(
    '%s es un navegador de verdad',
    (cual) => {
      expect(NavegadorApp.detectar(UA[cual])).toBeNull()
    },
  )

  it('sin user agent no inventa nada', () => {
    expect(NavegadorApp.detectar('')).toBeNull()
  })

  it('el nombre es el que se muestra en pantalla', () => {
    expect(NavegadorApp.detectar(UA.tiktokIos)?.nombre).toBe('TikTok')
    expect(NavegadorApp.detectar(UA.linkedinIos)?.nombre).toBe('LinkedIn')
  })
})

describe('NavegadorApp · el link para abrir en Chrome', () => {
  it('conserva la ruta y la búsqueda (los utm del posteo), y deja el # afuera', () => {
    expect(
      NavegadorApp.enChrome('https://cuantomefalta.app/?utm_source=instagram&utm_campaign=dic26#algo'),
    ).toBe(
      'intent://cuantomefalta.app/?utm_source=instagram&utm_campaign=dic26#Intent;scheme=https;package=com.android.chrome;end',
    )
  })

  it('funciona con una página por carrera', () => {
    expect(NavegadorApp.enChrome('https://cuantomefalta.app/uade/ingenieria-en-informatica/')).toBe(
      'intent://cuantomefalta.app/uade/ingenieria-en-informatica/#Intent;scheme=https;package=com.android.chrome;end',
    )
  })
})
