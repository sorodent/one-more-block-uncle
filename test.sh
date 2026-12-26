#!/bin/sh
# Runs independent groups of tests at the same time. Fails if any group fails.
pids=
for group in 'name-pattern=mountain 11' 'name-pattern=mountain 12' 'name-pattern=mountain 13' 'skip-pattern=mountain 1[123]'; do
  node --test --test-reporter=dot "--test-$group" sim.test.js & pids="$pids $!"
done
failed=0
for pid in $pids; do wait "$pid" || failed=1; done
[ $failed = 0 ] && echo ' all groups passed' || echo ' FAILED'
exit $failed
