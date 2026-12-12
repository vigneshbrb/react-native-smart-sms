import {linkify} from '../src/util/links';

const links = (s: string) => linkify(s).filter(p => p.href).map(p => [p.text, p.href]);

describe('linkify', () => {
  it('returns plain text untouched', () => {
    expect(linkify('hello there')).toEqual([{text: 'hello there'}]);
    expect(linkify('')).toEqual([]);
  });
  it('keeps http/https as is', () => {
    expect(links('see https://a.com/x?y=1 now')).toEqual([['https://a.com/x?y=1', 'https://a.com/x?y=1']]);
    expect(links('http://a.com')).toEqual([['http://a.com', 'http://a.com']]);
  });
  it('adds https to www and bare domains', () => {
    expect(links('go www.example.org/p')).toEqual([['www.example.org/p', 'https://www.example.org/p']]);
    expect(links('Track: amzn.in/xyz123')).toEqual([['amzn.in/xyz123', 'https://amzn.in/xyz123']]);
  });
  it('strips trailing punctuation', () => {
    expect(links('Visit amzn.in/ab, or (https://a.com/b).')).toEqual([['amzn.in/ab', 'https://amzn.in/ab'], ['https://a.com/b', 'https://a.com/b']]);
  });
  it('preserves surrounding text in order', () => {
    expect(linkify('a bit.ly/x b').map(p => p.text).join('')).toBe('a bit.ly/x b');
  });
  it('ignores non-links', () => {
    expect(links('e.g. ok.Thanks 1.5 Rs.500 v1.2')).toEqual([]);
  });
  it('detects emails and not as urls', () => {
    expect(links('mail me@site.com now')).toEqual([['me@site.com', 'mailto:me@site.com']]);
  });
  it('detects phone numbers but not short codes', () => {
    expect(links('call +91 98765 43210 or 9876543210')).toEqual([['+91 98765 43210', 'tel:+919876543210'], ['9876543210', 'tel:9876543210']]);
    expect(links('OTP 123456 amount 1500')).toEqual([]);
  });
});
