import { BadgeData } from './BadgeTypes';
import badgeFrontTemplate from './templates/badge-front-template.svg?raw';
import badgeBackTemplate from './templates/badge-back-template.svg?raw';

export class BadgeRenderer {
  /**
   * Generates a complete SVG string by replacing placeholders in the template
   * with the provided player data.
   */
  static renderSVG(data: BadgeData, side: 'front' | 'back'): string {
    let svg = side === 'front' ? badgeFrontTemplate : badgeBackTemplate;
    
    // Replace dynamic regions
    svg = svg.replace('{{DISPLAY_NAME}}', this.escapeXML(data.displayName || 'Operative'));
    svg = svg.replace('{{ROLE}}', this.escapeXML(data.role || 'Agent'));
    svg = svg.replace('{{EVENT_NAME}}', this.escapeXML(data.eventName || 'BREAK THE BOT'));
    svg = svg.replace('{{LEVEL}}', this.escapeXML(data.level || 'LEVEL 1'));
    svg = svg.replace('{{FOOTER}}', this.escapeXML(data.footer || 'SECURITY CLEARED'));
    svg = svg.replace('{{UID}}', this.escapeXML(data.uid || 'BTB-0000'));
    
    // Default QR code transparent pixel if none provided
    const emptyQr = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    svg = svg.replace('{{QR_CODE}}', data.qrCodeBase64 || emptyQr);
    
    return svg;
  }

  /**
   * Generates an Object URL from the rendered SVG string.
   * Note: The caller is responsible for revoking the object URL when done.
   */
  static generateObjectURL(data: BadgeData, side: 'front' | 'back'): string {
    const svgString = this.renderSVG(data, side);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    return URL.createObjectURL(blob);
  }

  /**
   * Helper to escape special XML characters to prevent SVG breakage.
   */
  private static escapeXML(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }
}
