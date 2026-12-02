import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLineStatusFlexMessage,
  calculateDistanceKm,
  computeDashboardMetrics,
  estimateEtaMinutes,
  filterTickets,
  findNearestTechnician,
  formatBytes,
  generateNextTicketCode,
} from './fieldLogic';
import { SEED_TECHNICIANS, SEED_TICKETS } from '../data/seedData';

test('calculateDistanceKm computes Haversine distance accurately', () => {
  // Asok to Phrom Phong approx ~1.2 - 1.5 km
  const dist = calculateDistanceKm(13.7367, 100.5605, 13.7279, 100.5675);
  assert.ok(dist > 0.8 && dist < 2.0, `Expected ~1.2km, got ${dist}`);
  assert.equal(calculateDistanceKm(13.7, 100.5, 13.7, 100.5), 0);
});

test('estimateEtaMinutes converts distance into realistic city travel time', () => {
  assert.equal(estimateEtaMinutes(0), 1);
  assert.equal(estimateEtaMinutes(14, 28), 30);
});

test('findNearestTechnician prefers specialty match and availability', () => {
  const factoryDispatch = findNearestTechnician(
    SEED_TECHNICIANS,
    13.5418,
    100.6425,
    'factory'
  );
  assert.equal(factoryDispatch.technician?.id, 'tech-03');
  assert.ok(factoryDispatch.distanceKm > 5);
  assert.ok(factoryDispatch.etaMinutes >= 10);
});

test('computeDashboardMetrics counts ticket statuses and active techs properly', () => {
  const metrics = computeDashboardMetrics(SEED_TICKETS, SEED_TECHNICIANS);
  assert.equal(metrics.totalTickets, 5);
  assert.equal(metrics.pendingCount, 1);
  assert.equal(metrics.activeFieldCount, 3);
  assert.equal(metrics.completedCount, 1);
  assert.equal(metrics.availableTechs, 2);
});

test('filterTickets filters by business type, status, and search query', () => {
  const condoOnly = filterTickets(SEED_TICKETS, {
    businessType: 'condo',
    statusCode: 'all',
    searchQuery: '',
  });
  assert.equal(condoOnly.length, 2);

  const searchMatch = filterTickets(SEED_TICKETS, {
    businessType: 'all',
    statusCode: 'all',
    searchQuery: 'E47',
  });
  assert.equal(searchMatch.length, 1);
  assert.equal(searchMatch[0].ticket_code, 'FX-2602');
});

test('generateNextTicketCode increments highest numeric suffix', () => {
  assert.equal(generateNextTicketCode(SEED_TICKETS), 'FX-2606');
  assert.equal(generateNextTicketCode([]), 'FX-2601');
});

test('buildLineStatusFlexMessage includes ticket code, status, and technician', () => {
  const msg = buildLineStatusFlexMessage(
    SEED_TICKETS[0],
    'กำลังซ่อมบำรุง',
    'สมชาย วัฒนากูล'
  );
  assert.ok(msg.includes('FX-2601'));
  assert.ok(msg.includes('กำลังซ่อมบำรุง'));
  assert.ok(msg.includes('สมชาย วัฒนากูล'));
});

test('formatBytes formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.00 MB');
});
