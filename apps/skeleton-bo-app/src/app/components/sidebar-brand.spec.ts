import { describe, expect, it } from 'vitest';
import { boEnvironment } from './sidebar-brand';

describe('boEnvironment', () => {
  it.each([
    ['localhost', 'LOCAL'],
    ['127.0.0.1', 'LOCAL'],
    ['bo.skeleton.localhost', 'LOCAL'],
    ['bo-preprod.skeleton.example', 'PREPROD'],
    ['bo-dev.skeleton.example', 'DEV'],
    ['bo.skeleton.example', 'PROD'],
    // A name merely containing the words is not one of those environments.
    ['bo.developer-tools.example', 'PROD'],
  ])('reads %s as %s', (hostname, environment) => {
    expect(boEnvironment(hostname)).toBe(environment);
  });
});
