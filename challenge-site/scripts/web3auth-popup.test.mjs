// Email sign-in code window: only Web3Auth popups are tracked, so the sign-in help bar can bring the right one back.
// Run: node --experimental-strip-types --import ./scripts/ts-alias-hooks.mjs --test scripts/web3auth-popup.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { focusWeb3AuthPopup, isWeb3AuthPopupUrl, web3AuthPopupOpen } from '../src/lib/web3auth-login.ts';

test('Web3Auth and openlogin popups are recognised', () => {
  assert.equal(isWeb3AuthPopupUrl('https://passwordless.web3auth.io/v10/?x=1'), true);
  assert.equal(isWeb3AuthPopupUrl('https://auth.web3auth.io/v10/start#a=b'), true);
  assert.equal(isWeb3AuthPopupUrl(new URL('https://app.openlogin.com/start')), true);
});

test('other windows are not', () => {
  assert.equal(isWeb3AuthPopupUrl('https://accounts.google.com/o/oauth2'), false);
  assert.equal(isWeb3AuthPopupUrl('https://web3auth.io.evil.example/'), false);
  assert.equal(isWeb3AuthPopupUrl('https://evilweb3auth.io/'), false);
  assert.equal(isWeb3AuthPopupUrl('http://passwordless.web3auth.io/'), false);
  assert.equal(isWeb3AuthPopupUrl(undefined), false);
});

test('with no popup open there is nothing to focus', () => {
  assert.equal(web3AuthPopupOpen(), false);
  assert.equal(focusWeb3AuthPopup(), false);
});
