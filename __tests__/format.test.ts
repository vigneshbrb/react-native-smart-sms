import {contextChips, highlight, isMachineSender} from '../src/util/format';

describe('format utils', () => {
  it('detects machine senders', () => {
    expect(isMachineSender('VM-ICICIB')).toBe(true);
    expect(isMachineSender('56161')).toBe(true);
    expect(isMachineSender('+91 98765 43210')).toBe(false);
  });

  it('highlights every case-insensitive hit', () => {
    expect(highlight('Invoice and invoice', 'INVOICE')).toEqual([
      {text: 'Invoice', hit: true},
      {text: ' and ', hit: false},
      {text: 'invoice', hit: true},
    ]);
    expect(highlight('abc', '')).toEqual([{text: 'abc', hit: false}]);
  });

  it('shows "Copy code" only for an incoming OTP', () => {
    expect(contextChips({type: 1, otp: {code: '123456'}})).toEqual([{label: 'Copy code', code: '123456'}]);
    expect(contextChips({type: 2, otp: {code: '123456'}})).toEqual([]);
    expect(contextChips({type: 1})).toEqual([]);
  });
});
