"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");

const { planPoolRebalance } = require("../proxy/balance");

test.describe("xmr-node-proxy balance helpers", { concurrency: false }, () => {
    test("planPoolRebalance moves miners off an overloaded pool", () => {
        const result = planPoolRebalance({
            developerShare: 0,
            isPoolUsable(poolName) {
                return poolName === "alpha" || poolName === "beta";
            },
            miners: [
                { active: true, avgSpeed: 60, minerId: "m1", pool: "alpha", workerId: "w1" },
                { active: true, avgSpeed: 40, minerId: "m2", pool: "alpha", workerId: "w1" }
            ],
            pools: [
                { devPool: false, name: "alpha", share: 50 },
                { devPool: false, name: "beta", share: 50 }
            ]
        });

        assert.deepEqual(result.warnings, []);
        assert.deepEqual(result.changes, [
            { workerId: "w1", minerId: "m2", pool: "beta" }
        ]);
    });

    test("planPoolRebalance reports when no active pools are available", () => {
        const result = planPoolRebalance({
            developerShare: 1,
            isPoolUsable() {
                return false;
            },
            miners: [
                { active: true, avgSpeed: 50, minerId: "m1", pool: "alpha", workerId: "w1" }
            ],
            pools: [
                { devPool: false, name: "alpha", share: 100 },
                { devPool: true, name: "devshare", share: 0 }
            ]
        });

        assert.deepEqual(result.changes, []);
        assert.deepEqual(result.warnings, [
            { reason: "no-active-pools" }
        ]);
    });

    test("planPoolRebalance returns an oversized miner from the developer pool without oscillating", () => {
        const pools = [
            { devPool: false, name: "alpha", share: 100 },
            { devPool: true, name: "devshare", share: 0 }
        ];
        const isPoolUsable = () => true;
        const first = planPoolRebalance({
            developerShare: 1,
            isPoolUsable,
            miners: [
                { active: true, avgSpeed: 18000, minerId: "m1", pool: "alpha", workerId: "w1" },
                { active: true, avgSpeed: 12000, minerId: "m2", pool: "devshare", workerId: "w1" }
            ],
            pools
        });

        assert.deepEqual(first.warnings, []);
        assert.deepEqual(first.changes, [
            { workerId: "w1", minerId: "m2", pool: "alpha" }
        ]);

        const second = planPoolRebalance({
            developerShare: 1,
            isPoolUsable,
            miners: [
                { active: true, avgSpeed: 18000, minerId: "m1", pool: "alpha", workerId: "w1" },
                { active: true, avgSpeed: 12000, minerId: "m2", pool: "alpha", workerId: "w1" }
            ],
            pools
        });

        assert.deepEqual(second.warnings, []);
        assert.deepEqual(second.changes, []);
    });

    test("planPoolRebalance keeps developer pool miners once excess is cleared", () => {
        const result = planPoolRebalance({
            developerShare: 1,
            isPoolUsable: () => true,
            miners: [
                { active: true, avgSpeed: 99000, minerId: "m1", pool: "alpha", workerId: "w1" },
                { active: true, avgSpeed: 600, minerId: "m2", pool: "devshare", workerId: "w1" },
                { active: true, avgSpeed: 500, minerId: "m3", pool: "devshare", workerId: "w1" }
            ],
            pools: [
                { devPool: false, name: "alpha", share: 100 },
                { devPool: true, name: "devshare", share: 0 }
            ]
        });

        assert.deepEqual(result.warnings, []);
        assert.deepEqual(result.changes, [
            { workerId: "w1", minerId: "m2", pool: "alpha" }
        ]);
    });
});
