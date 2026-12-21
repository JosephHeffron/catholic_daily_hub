import QRCode from 'qrcode'

/** A QR code for `url` as an SVG string (black on white, so it prints on any paper). */
export function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#000000', light: '#ffffff' },
  })
}
