/* ==========================================================================
   BLOCKSORT — sorting algorithms
   Every algorithm is a generator that yields plain "frame" objects:
   { array, comparing, swapping, writing, pivot, sorted, line, message,
     comparisons, swaps, writes, aux }

   swaps  = number of swaps (each swap moves 2 values)
   writes = number of single-value writes (shifts, overwrites, copies)
   Moves shown in the UI = swaps * 2 + writes.
   ========================================================================== */

(function () {
  "use strict";

  function makeSnap(a, done, counters, n) {
    return function snap(opts) {
      opts = opts || {};
      const sorted = [];
      for (let i = 0; i < n; i++) {
        if (done[i]) sorted.push(i);
      }
      return {
        array: a.slice(),
        comparing: opts.comparing || [],
        swapping: opts.swapping || [],
        writing: opts.writing || [],
        pivot: opts.pivot === undefined ? null : opts.pivot,
        sorted: sorted,
        line: opts.line === undefined ? 0 : opts.line,
        message: opts.message || "",
        comparisons: counters.comparisons,
        swaps: counters.swaps,
        writes: counters.writes,
        aux: opts.aux || null
      };
    };
  }

  /* ------------------------------------------------------------------------
     Bubble Sort
     ------------------------------------------------------------------------ */
  function* bubbleSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    for (let i = 0; i < n - 1; i++) {
      let swapped = false;

      for (let j = 0; j < n - i - 1; j++) {
        const left = a[j];
        const right = a[j + 1];
        c.comparisons++;
        yield snap({
          comparing: [j, j + 1],
          line: 3,
          message: `Compare ${left} and ${right}.`
        });

        if (left > right) {
          a[j] = right;
          a[j + 1] = left;
          c.swaps++;
          swapped = true;
          yield snap({
            swapping: [j, j + 1],
            line: 4,
            message: `${left} > ${right} — swap them.`
          });
        }
      }

      done[n - 1 - i] = true;

      if (!swapped) {
        done.fill(true);
        yield snap({
          line: 6,
          message: `No swaps in that pass, so the array is sorted early. ${c.comparisons} comparisons, ${c.swaps} swaps.`
        });
        return;
      }
    }

    done.fill(true);
    yield snap({
      line: 7,
      message: `Sorted! ${c.comparisons} comparisons and ${c.swaps} swaps.`
    });
  }

  /* ------------------------------------------------------------------------
     Selection Sort
     ------------------------------------------------------------------------ */
  function* selectionSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    for (let i = 0; i < n - 1; i++) {
      let min = i;

      for (let j = i + 1; j < n; j++) {
        const candidate = a[j];
        const current = a[min];
        c.comparisons++;

        if (candidate < current) {
          yield snap({
            comparing: [j, min],
            line: 3,
            message: `Compare ${candidate} with the current minimum ${current}: ${candidate} is smaller.`
          });
          min = j;
          yield snap({
            comparing: [j, min],
            line: 4,
            message: `New smallest value so far: ${candidate}.`
          });
        } else {
          yield snap({
            comparing: [j, min],
            line: 3,
            message: `Compare ${candidate} with the current minimum ${current}: keep ${current}.`
          });
        }
      }

      if (min !== i) {
        const first = a[i];
        const smallest = a[min];
        a[i] = smallest;
        a[min] = first;
        c.swaps++;
        yield snap({
          swapping: [i, min],
          line: 5,
          message: `Swap the minimum ${smallest} into place; ${first} moves to its old slot.`
        });
      }

      done[i] = true;
      yield snap({
        line: 6,
        message: `${a[i]} is locked in — that slot is final.`
      });
    }

    done[n - 1] = true;
    yield snap({
      line: 7,
      message: `Sorted! ${c.comparisons} comparisons and ${c.swaps} swaps.`
    });
  }

  /* ------------------------------------------------------------------------
     Insertion Sort
     ------------------------------------------------------------------------ */
  function* insertionSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    for (let i = 1; i < n; i++) {
      const key = a[i];
      const held = { items: [{ label: "Held key", values: [key] }] };
      let j = i - 1;

      while (j >= 0) {
        const left = a[j];
        c.comparisons++;

        if (left > key) {
          yield snap({
            comparing: [j],
            pivot: j + 1,
            line: 2,
            message: `Compare ${left} with held key ${key}: ${left} > ${key}, so shift ${left} right.`,
            aux: held
          });
          a[j + 1] = a[j];
          j--;
          c.writes++;
          yield snap({
            writing: [j + 1],
            pivot: j + 1,
            line: 3,
            message: `Shift ${left} one slot to the right. The key ${key} stays held in the scratchpad.`,
            aux: held
          });
        } else {
          yield snap({
            comparing: [j],
            pivot: j + 1,
            line: 2,
            message: `Compare ${left} with held key ${key}: ${left} <= ${key}, so the key stays after it.`,
            aux: held
          });
          break;
        }
      }

      a[j + 1] = key;
      c.writes++;
      yield snap({
        writing: [j + 1],
        line: 5,
        message: `Drop key ${key} into the gap.`
      });
    }

    done.fill(true);
    yield snap({
      line: 6,
      message: `Sorted! ${c.comparisons} comparisons and ${c.writes} writes.`
    });
  }

  /* ------------------------------------------------------------------------
     Merge Sort (top-down)
     ------------------------------------------------------------------------ */
  function* mergeSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    function* merge(lo, mid, hi) {
      const left = a.slice(lo, mid + 1);
      const right = a.slice(mid + 1, hi + 1);
      let i = 0;
      let j = 0;
      let k = lo;

      const aux = function () {
        return {
          items: [
            { label: "Left", values: left.slice(i) },
            { label: "Right", values: right.slice(j) },
            { label: "Merged", values: a.slice(lo, k) }
          ]
        };
      };

      yield snap({
        line: 6,
        message: `Copy the two halves into helper arrays: left [${left.join(", ")}] and right [${right.join(", ")}].`,
        aux: aux()
      });

      while (i < left.length && j < right.length) {
        c.comparisons++;
        yield snap({
          comparing: [k],
          line: 7,
          message: `Compare left ${left[i]} with right ${right[j]}.`,
          aux: aux()
        });

        if (left[i] <= right[j]) {
          const value = left[i];
          a[k] = value;
          i++;
          k++;
          c.writes++;
          yield snap({
            writing: [k - 1],
            line: 8,
            message: `${value} <= ${right[j]} — write ${value} next.`,
            aux: aux()
          });
        } else {
          const value = right[j];
          const other = left[i];
          a[k] = value;
          j++;
          k++;
          c.writes++;
          yield snap({
            writing: [k - 1],
            line: 8,
            message: `${value} < ${other} — write ${value} next.`,
            aux: aux()
          });
        }
      }

      while (i < left.length) {
        const value = left[i];
        a[k] = value;
        i++;
        k++;
        c.writes++;
        yield snap({
          writing: [k - 1],
          line: 9,
          message: `Right half is empty — copy leftover ${value}.`,
          aux: aux()
        });
      }

      while (j < right.length) {
        const value = right[j];
        a[k] = value;
        j++;
        k++;
        c.writes++;
        yield snap({
          writing: [k - 1],
          line: 9,
          message: `Left half is empty — copy leftover ${value}.`,
          aux: aux()
        });
      }
    }

    function* sort(lo, hi) {
      if (lo >= hi) return;

      const mid = Math.floor((lo + hi) / 2);
      const slice = a.slice(lo, hi + 1);
      yield snap({
        line: 2,
        message: `Split [${slice.join(", ")}] into two halves.`,
        aux: { items: [{ label: "Splitting", values: slice }] }
      });

      yield* sort(lo, mid);
      yield* sort(mid + 1, hi);
      yield* merge(lo, mid, hi);
    }

    yield* sort(0, n - 1);

    done.fill(true);
    yield snap({
      line: 10,
      message: `Sorted! ${c.comparisons} comparisons and ${c.writes} writes.`
    });
  }

  /* ------------------------------------------------------------------------
     Quick Sort (Lomuto partition, last element as pivot)
     ------------------------------------------------------------------------ */
  function* quickSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    function* sort(lo, hi) {
      if (lo > hi) return;
      if (lo === hi) {
        done[lo] = true;
        return;
      }

      const pivotValue = a[hi];
      let i = lo;

      for (let j = lo; j < hi; j++) {
        const value = a[j];
        c.comparisons++;

        if (value < pivotValue) {
          if (i !== j) {
            yield snap({
              comparing: [j],
              pivot: hi,
              line: 5,
              message: `Compare ${value} with pivot ${pivotValue}: ${value} < ${pivotValue}, so move it to the left group.`
            });
            const other = a[i];
            a[i] = a[j];
            a[j] = other;
            c.swaps++;
            yield snap({
              swapping: [i, j],
              pivot: hi,
              line: 6,
              message: `Swap ${other} and ${value} to grow the smaller-than-pivot group.`
            });
          } else {
            yield snap({
              comparing: [j],
              pivot: hi,
              line: 5,
              message: `Compare ${value} with pivot ${pivotValue}: ${value} < ${pivotValue}, and it is already in the left group.`
            });
          }
          i++;
        } else {
          yield snap({
            comparing: [j],
            pivot: hi,
            line: 5,
            message: `Compare ${value} with pivot ${pivotValue}: ${value} is not smaller, so leave it on the right.`
          });
        }
      }

      if (i !== hi) {
        const other = a[i];
        a[i] = a[hi];
        a[hi] = other;
        c.swaps++;
        yield snap({
          swapping: [i, hi],
          line: 7,
          message: `Swap pivot ${pivotValue} into place between the smaller and larger values.`
        });
      }

      done[i] = true;
      yield snap({
        line: 7,
        message: `Pivot ${pivotValue} is now in its final slot.`
      });

      yield* sort(lo, i - 1);
      yield* sort(i + 1, hi);
    }

    yield* sort(0, n - 1);

    done.fill(true);
    yield snap({
      line: 10,
      message: `Sorted! ${c.comparisons} comparisons and ${c.swaps} swaps.`
    });
  }

  /* ------------------------------------------------------------------------
     Heap Sort (max-heap)
     ------------------------------------------------------------------------ */
  function* heapSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    function* siftDown(root, size) {
      while (true) {
        let largest = root;
        const left = 2 * root + 1;
        const right = 2 * root + 2;

        if (left < size) {
          c.comparisons++;
          const leftValue = a[left];
          const current = a[largest];
          yield snap({
            comparing: [largest, left],
            line: 10,
            message: `Compare left child ${leftValue} with parent ${current}.`
          });
          if (leftValue > current) largest = left;
        }

        if (right < size) {
          c.comparisons++;
          const rightValue = a[right];
          const current = a[largest];
          yield snap({
            comparing: [largest, right],
            line: 11,
            message: `Compare right child ${rightValue} with ${current === rightValue ? "its sibling" : current}.`
          });
          if (rightValue > current) largest = right;
        }

        if (largest === root) break;

        const parent = a[root];
        const child = a[largest];
        a[root] = child;
        a[largest] = parent;
        c.swaps++;
        yield snap({
          swapping: [root, largest],
          line: 12,
          message: `${child} > ${parent} — swap the parent down and keep sifting.`
        });

        root = largest;
      }
    }

    for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {
      yield* siftDown(i, n);
    }

    yield snap({
      line: 0,
      message: `Max-heap built: the largest value, ${a[0]}, is now at the root.`
    });

    for (let end = n - 1; end > 0; end--) {
      const largest = a[0];
      const last = a[end];
      a[0] = last;
      a[end] = largest;
      c.swaps++;
      done[end] = true;

      yield snap({
        swapping: [0, end],
        line: 4,
        message: `Move the largest value ${largest} to the end, then leave that slot alone.`
      });

      yield* siftDown(0, end);
    }

    done.fill(true);
    yield snap({
      line: 6,
      message: `Sorted! ${c.comparisons} comparisons and ${c.swaps} swaps.`
    });
  }

  /* ------------------------------------------------------------------------
     Shell Sort (halving gaps)
     ------------------------------------------------------------------------ */
  function* shellSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    let gap = Math.floor(n / 2);

    while (gap > 0) {
      for (let i = gap; i < n; i++) {
        const key = a[i];
        const held = { items: [{ label: "Held key", values: [key] }] };
        let j = i;

        while (j >= gap) {
          const left = a[j - gap];
          c.comparisons++;

          if (left > key) {
            yield snap({
              comparing: [j - gap],
              pivot: j,
              line: 4,
              message: `Gap ${gap}: compare ${left} with held key ${key}. ${left} > ${key}, so shift it.`,
              aux: held
            });
            a[j] = a[j - gap];
            j -= gap;
            c.writes++;
            yield snap({
              writing: [j + gap],
              pivot: j + gap,
              line: 5,
              message: `Shift ${left} right by ${gap} slot${gap === 1 ? "" : "s"}. The key ${key} stays held.`,
              aux: held
            });
          } else {
            yield snap({
              comparing: [j - gap],
              pivot: j,
              line: 4,
              message: `Gap ${gap}: compare ${left} with held key ${key}. ${left} <= ${key}, so stop shifting.`,
              aux: held
            });
            break;
          }
        }

        a[j] = key;
        c.writes++;
        yield snap({
          writing: [j],
          line: 6,
          message: `Place held value ${key} in the gap.`
        });
      }

      gap = Math.floor(gap / 2);
      if (gap > 0) {
        yield snap({
          line: 7,
          message: `Tighten the gap to ${gap} and do it again.`
        });
      }
    }

    done.fill(true);
    yield snap({
      line: 8,
      message: `Sorted! ${c.comparisons} comparisons and ${c.writes} writes.`
    });
  }

  /* ------------------------------------------------------------------------
     Cocktail Shaker Sort
     ------------------------------------------------------------------------ */
  function* cocktailSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    let start = 0;
    let end = n - 1;
    let swapped = true;

    while (swapped && start < end) {
      swapped = false;

      for (let i = start; i < end; i++) {
        const left = a[i];
        const right = a[i + 1];
        c.comparisons++;
        yield snap({
          comparing: [i, i + 1],
          line: 4,
          message: `Forward pass: compare ${left} and ${right}.`
        });
        if (left > right) {
          a[i] = right;
          a[i + 1] = left;
          c.swaps++;
          swapped = true;
          yield snap({
            swapping: [i, i + 1],
            line: 4,
            message: `${left} > ${right} — swap them.`
          });
        }
      }

      done[end] = true;
      end--;

      for (let i = end - 1; i >= start; i--) {
        const left = a[i];
        const right = a[i + 1];
        c.comparisons++;
        yield snap({
          comparing: [i, i + 1],
          line: 7,
          message: `Backward pass: compare ${left} and ${right}.`
        });
        if (left > right) {
          a[i] = right;
          a[i + 1] = left;
          c.swaps++;
          swapped = true;
          yield snap({
            swapping: [i, i + 1],
            line: 7,
            message: `${left} > ${right} — swap them.`
          });
        }
      }

      done[start] = true;
      start++;
    }

    done.fill(true);
    yield snap({
      line: 9,
      message: swapped
        ? `Sorted! ${c.comparisons} comparisons and ${c.swaps} swaps.`
        : `Sorted early — a full forward and backward pass made no swaps. ${c.comparisons} comparisons, ${c.swaps} swaps.`
    });
  }

  /* ------------------------------------------------------------------------
     Comb Sort
     ------------------------------------------------------------------------ */
  function* combSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    let gap = n;
    let swapped = true;

    while (gap > 1 || swapped) {
      gap = Math.max(1, Math.floor(gap / 1.3));
      swapped = false;

      yield snap({
        line: 2,
        message: `Set the gap to ${gap}: compare values that are ${gap} slot${gap === 1 ? "" : "s"} apart.`
      });

      for (let i = 0; i + gap < n; i++) {
        const left = a[i];
        const right = a[i + gap];
        c.comparisons++;
        yield snap({
          comparing: [i, i + gap],
          line: 5,
          message: `Gap ${gap}: compare ${left} and ${right}.`
        });

        if (left > right) {
          a[i] = right;
          a[i + gap] = left;
          c.swaps++;
          swapped = true;
          yield snap({
            swapping: [i, i + gap],
            line: 6,
            message: `${left} > ${right} — swap across the gap.`
          });
        }
      }
    }

    done.fill(true);
    yield snap({
      line: 7,
      message: `Sorted! ${c.comparisons} comparisons and ${c.swaps} swaps.`
    });
  }

  /* ------------------------------------------------------------------------
     Gnome Sort
     ------------------------------------------------------------------------ */
  function* gnomeSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    let pos = 0;

    while (pos < n) {
      if (pos === 0) {
        pos++;
        continue;
      }

      const left = a[pos - 1];
      const right = a[pos];
      c.comparisons++;

      if (right >= left) {
        yield snap({
          comparing: [pos - 1, pos],
          line: 2,
          message: `Compare ${left} and ${right}: they are in order, so step forward.`
        });
        pos++;
      } else {
        yield snap({
          comparing: [pos - 1, pos],
          line: 2,
          message: `Compare ${left} and ${right}: out of order, so swap and step back.`
        });
        a[pos - 1] = right;
        a[pos] = left;
        c.swaps++;
        yield snap({
          swapping: [pos - 1, pos],
          line: 5,
          message: `${left} > ${right} — swap them and step back.`
        });
        pos--;
      }
    }

    done.fill(true);
    yield snap({
      line: 7,
      message: `Sorted! ${c.comparisons} comparisons and ${c.swaps} swaps.`
    });
  }

  /* ------------------------------------------------------------------------
     Odd-Even Sort (brick sort)
     ------------------------------------------------------------------------ */
  function* oddEvenSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    let sorted = false;
    let rounds = 0;

    while (!sorted) {
      sorted = true;
      rounds++;

      for (let i = 1; i + 1 < n; i += 2) {
        const left = a[i];
        const right = a[i + 1];
        c.comparisons++;
        yield snap({
          comparing: [i, i + 1],
          line: 4,
          message: `Odd-indexed pair: compare ${left} and ${right}.`
        });
        if (left > right) {
          a[i] = right;
          a[i + 1] = left;
          c.swaps++;
          sorted = false;
          yield snap({
            swapping: [i, i + 1],
            line: 4,
            message: `${left} > ${right} — swap them.`
          });
        }
      }

      for (let i = 0; i + 1 < n; i += 2) {
        const left = a[i];
        const right = a[i + 1];
        c.comparisons++;
        yield snap({
          comparing: [i, i + 1],
          line: 6,
          message: `Even-indexed pair: compare ${left} and ${right}.`
        });
        if (left > right) {
          a[i] = right;
          a[i + 1] = left;
          c.swaps++;
          sorted = false;
          yield snap({
            swapping: [i, i + 1],
            line: 6,
            message: `${left} > ${right} — swap them.`
          });
        }
      }
    }

    done.fill(true);
    yield snap({
      line: 7,
      message: `Sorted after ${rounds} round${rounds === 1 ? "" : "s"}! ${c.comparisons} comparisons and ${c.swaps} swaps.`
    });
  }

  /* ------------------------------------------------------------------------
     Counting Sort (stable, values are whole numbers)
     ------------------------------------------------------------------------ */
  function* countingSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    const max = Math.max.apply(null, a);
    const counts = new Array(max + 1).fill(0);

    const countItems = function () {
      const items = [];
      for (let v = 0; v <= max; v++) {
        if (counts[v] > 0) items.push(`${v}: ${counts[v]}`);
      }
      return items;
    };

    for (let i = 0; i < n; i++) {
      const x = a[i];
      counts[x]++;
      yield snap({
        pivot: i,
        line: 2,
        message: `Count value ${x}: it has appeared ${counts[x]} time${counts[x] === 1 ? "" : "s"} so far.`,
        aux: { items: [{ label: "Counts (value: times)", values: countItems() }] }
      });
    }

    const starts = new Array(max + 1).fill(0);
    const firstStart = new Array(max + 1).fill(0);
    let running = 0;
    for (let v = 0; v <= max; v++) {
      starts[v] = running;
      firstStart[v] = running;
      running += counts[v];
    }

    const startItems = function () {
      const items = [];
      for (let v = 0; v <= max; v++) {
        if (counts[v] > 0) items.push(`${v} -> ${starts[v]}`);
      }
      return items;
    };

    yield snap({
      line: 3,
      message: "Add up the counts to find where each value's block starts.",
      aux: { items: [{ label: "Next free slot", values: startItems() }] }
    });

    const output = new Array(n).fill(null);
    const outputItems = function () {
      return output.map(function (v) {
        return v === null ? "." : String(v);
      });
    };

    for (let i = 0; i < n; i++) {
      const x = a[i];
      const pos = starts[x];
      output[pos] = x;
      starts[x]++;
      c.writes++;
      yield snap({
        pivot: i,
        line: 7,
        message: `Put ${x} into the output at position ${pos + 1}, then move that value's next free slot along.`,
        aux: {
          items: [
            { label: "Next free slot", values: startItems() },
            { label: "Output", values: outputItems() }
          ]
        }
      });
    }

    for (let i = 0; i < n; i++) {
      const value = output[i];
      a[i] = value;
      c.writes++;
      yield snap({
        writing: [i],
        line: 9,
        message: `Copy ${value} from the output back into the array.`,
        aux: { items: [{ label: "Output", values: outputItems() }] }
      });
    }

    done.fill(true);
    yield snap({
      line: 10,
      message: `Sorted with zero comparisons! ${c.writes} writes moved values into and out of the output array.`
    });
  }

  /* ------------------------------------------------------------------------
     Radix Sort (LSD, base 10, values 0–99 in this playground)
     ------------------------------------------------------------------------ */
  function* radixSort(input) {
    const a = input.slice();
    const n = a.length;
    const done = new Array(n).fill(false);
    const c = { comparisons: 0, swaps: 0, writes: 0 };
    const snap = makeSnap(a, done, c, n);

    const max = Math.max.apply(null, a);
    const limit = Math.max(max, 1);
    let passes = 0;

    const bucketItems = function (buckets) {
      const items = [];
      for (let d = 0; d < 10; d++) {
        if (buckets[d].length > 0) items.push(`${d}: ${buckets[d].join(", ")}`);
      }
      return items.length > 0 ? items : ["empty"];
    };

    for (let place = 1; place <= limit; place *= 10) {
      passes++;
      const digitName = place === 1 ? "ones" : place === 10 ? "tens" : place === 100 ? "hundreds" : `place ${place}`;
      const buckets = [];
      for (let d = 0; d < 10; d++) buckets.push([]);

      yield snap({
        line: 2,
        message: `New pass: sort by the ${digitName} digit.`,
        aux: { items: [{ label: "Buckets", values: ["empty"] }] }
      });

      for (let i = 0; i < n; i++) {
        const x = a[i];
        const digit = Math.floor(x / place) % 10;
        buckets[digit].push(x);
        yield snap({
          pivot: i,
          line: 3,
          message: `${x} has ${digitName} digit ${digit}, so it goes into bucket ${digit}.`,
          aux: { items: [{ label: "Buckets", values: bucketItems(buckets) }] }
        });
      }

      const gathered = [];
      const bucketNumber = [];
      for (let d = 0; d < 10; d++) {
        for (let b = 0; b < buckets[d].length; b++) {
          gathered.push(buckets[d][b]);
          bucketNumber.push(d);
        }
      }

      for (let k = 0; k < n; k++) {
        a[k] = gathered[k];
        c.writes++;
        yield snap({
          writing: [k],
          line: 4,
          message: `Pour bucket ${bucketNumber[k]} back into the array: write ${gathered[k]}.`,
          aux: { items: [{ label: "Buckets", values: bucketItems(buckets) }] }
        });
      }
    }

    done.fill(true);
    yield snap({
      line: 5,
      message: `Sorted with zero comparisons! ${passes} digit pass${passes === 1 ? "" : "es"} and ${c.writes} writes.`
    });
  }

  /* ------------------------------------------------------------------------
     Algorithm catalogue
     ------------------------------------------------------------------------ */
  const SORT_ALGORITHMS = [
    {
      id: "bubble",
      name: "Bubble Sort",
      shortName: "Bubble",
      group: "comparison",
      groupLabel: "Comparison sort",
      family: "Exchange",
      best: "O(n)",
      average: "O(n²)",
      worst: "O(n²)",
      space: "O(1)",
      stable: true,
      inPlace: true,
      blurb: "Repeatedly compare neighbours and swap them if they are out of order. After each pass, the largest remaining value has bubbled to the end. If a pass makes no swaps, the array is already sorted.",
      tip: "Quick on arrays that are already or nearly sorted, because it can stop after one clean pass. On random data it is mostly a teaching tool.",
      code: [
        "for i = 0 to n - 2",
        "  swapped = false",
        "  for j = 0 to n - i - 2",
        "    if a[j] > a[j + 1]",
        "      swap a[j], a[j + 1]; swapped = true",
        "  mark a[n - i - 1] as sorted",
        "  if swapped = false: stop early",
        "array is sorted"
      ],
      run: bubbleSort
    },
    {
      id: "selection",
      name: "Selection Sort",
      shortName: "Selection",
      group: "comparison",
      groupLabel: "Comparison sort",
      family: "Selection",
      best: "O(n²)",
      average: "O(n²)",
      worst: "O(n²)",
      space: "O(1)",
      stable: false,
      inPlace: true,
      blurb: "Walk through the unsorted part to find the smallest value, then swap it into the next open slot. The sorted section grows from the left, one final placement at a time.",
      tip: "It always makes about n² / 2 comparisons, even on sorted input, but never performs more than n - 1 swaps. That makes it handy when writing data is expensive.",
      code: [
        "for i = 0 to n - 2",
        "  min = i",
        "  for j = i + 1 to n - 1",
        "    if a[j] < a[min]",
        "      min = j",
        "  if min != i: swap a[i], a[min]",
        "  mark a[i] as sorted",
        "array is sorted"
      ],
      run: selectionSort
    },
    {
      id: "insertion",
      name: "Insertion Sort",
      shortName: "Insertion",
      group: "comparison",
      groupLabel: "Comparison sort",
      family: "Insertion",
      best: "O(n)",
      average: "O(n²)",
      worst: "O(n²)",
      space: "O(1)",
      stable: true,
      inPlace: true,
      blurb: "Grow a sorted section on the left. Take the next value (the key), shift larger values one slot to the right, and drop the key into the gap.",
      tip: "Excellent for small arrays and nearly sorted data. If every key is already in place, the while loop never shifts anything and the sort runs in linear time.",
      code: [
        "for i = 1 to n - 1",
        "  key = a[i]; j = i - 1",
        "  while j >= 0 and a[j] > key",
        "    a[j + 1] = a[j]",
        "    j = j - 1",
        "  a[j + 1] = key",
        "array is sorted"
      ],
      run: insertionSort
    },
    {
      id: "merge",
      name: "Merge Sort",
      shortName: "Merge",
      group: "comparison",
      groupLabel: "Comparison sort",
      family: "Divide & conquer",
      best: "O(n log n)",
      average: "O(n log n)",
      worst: "O(n log n)",
      space: "O(n)",
      stable: true,
      inPlace: false,
      blurb: "Split the array in half until each piece has one element, then merge the pieces back together in order. Merging two sorted lists only needs one pass through each list.",
      tip: "Predictable O(n log n) time and stable, which is why it is popular for sorting linked lists and huge files. The trade-off is the O(n) scratch space shown in the scratchpad.",
      code: [
        "mergeSort(lo, hi):",
        "  if lo >= hi: return",
        "  mid = (lo + hi) // 2",
        "  mergeSort(lo, mid)",
        "  mergeSort(mid + 1, hi)",
        "  merge(lo, mid, hi):",
        "    copy a[lo..hi] into left and right",
        "    while both halves have values",
        "      write the smaller front value back into a",
        "    copy any leftover values back into a",
        "array is sorted"
      ],
      run: mergeSort
    },
    {
      id: "quick",
      name: "Quick Sort",
      shortName: "Quick",
      group: "comparison",
      groupLabel: "Comparison sort",
      family: "Divide & conquer",
      best: "O(n log n)",
      average: "O(n log n)",
      worst: "O(n²)",
      space: "O(log n)",
      stable: false,
      inPlace: true,
      blurb: "Choose the last value as a pivot, move everything smaller to its left and everything larger to its right, then sort both sides the same way. Each pivot lands in its final slot.",
      tip: "Very fast in practice, but already sorted input with a last-element pivot creates the worst case. Random or middle pivots usually keep it near O(n log n).",
      code: [
        "quickSort(lo, hi):",
        "  if lo >= hi: return",
        "  pivot = a[hi]",
        "  i = lo",
        "  for j = lo to hi - 1",
        "    if a[j] < pivot",
        "      swap a[i], a[j]; i = i + 1",
        "  swap a[i], a[hi]",
        "  quickSort(lo, i - 1)",
        "  quickSort(i + 1, hi)",
        "array is sorted"
      ],
      run: quickSort
    },
    {
      id: "heap",
      name: "Heap Sort",
      shortName: "Heap",
      group: "comparison",
      groupLabel: "Comparison sort",
      family: "Selection",
      best: "O(n log n)",
      average: "O(n log n)",
      worst: "O(n log n)",
      space: "O(1)",
      stable: false,
      inPlace: true,
      blurb: "Treat the array as a complete binary tree and build a max-heap, so every parent beats its children. Then swap the root (the largest value) to the end and restore the heap again and again.",
      tip: "Guaranteed O(n log n) time with no extra array. The trick is sifting each swapped-in root down to its proper level, shown as the blue-shaded tree work in the pseudocode.",
      code: [
        "build a max-heap:",
        "for i = n // 2 - 1 down to 0",
        "  siftDown(i, n)",
        "for end = n - 1 down to 1",
        "  swap a[0], a[end]; mark a[end] sorted",
        "  siftDown(0, end)",
        "array is sorted",
        "",
        "siftDown(root, size):",
        "  largest = root; L = 2 * root + 1; R = 2 * root + 2",
        "  if L < size and a[L] > a[largest]: largest = L",
        "  if R < size and a[R] > a[largest]: largest = R",
        "  if largest != root: swap a[root], a[largest]; repeat"
      ],
      run: heapSort
    },
    {
      id: "shell",
      name: "Shell Sort",
      shortName: "Shell",
      group: "comparison",
      groupLabel: "Comparison sort",
      family: "Insertion variant",
      best: "O(n log n)",
      average: "O(n log n)",
      worst: "O(n²)",
      space: "O(1)",
      stable: false,
      inPlace: true,
      blurb: "A gap-based version of insertion sort. Compare and shift values that are far apart first, then shrink the gap step by step until it becomes 1 for a final insertion-sort pass.",
      tip: "Big gaps move values across the array quickly, so later passes have much less work to do. The exact average speed depends on the gap sequence; halving is simple and effective.",
      code: [
        "gap = n // 2",
        "while gap > 0",
        "  for i = gap to n - 1",
        "    temp = a[i]; j = i",
        "    while j >= gap and a[j - gap] > temp",
        "      a[j] = a[j - gap]; j = j - gap",
        "    a[j] = temp",
        "  gap = gap // 2",
        "array is sorted"
      ],
      run: shellSort
    },
    {
      id: "cocktail",
      name: "Cocktail Shaker Sort",
      shortName: "Cocktail",
      group: "comparison",
      groupLabel: "Comparison sort",
      family: "Exchange",
      best: "O(n)",
      average: "O(n²)",
      worst: "O(n²)",
      space: "O(1)",
      stable: true,
      inPlace: true,
      blurb: "Bubble sort that travels both ways. One pass bubbles the largest value to the right end, then the next pass bubbles the smallest value to the left end, and the sorted walls close in from both sides.",
      tip: "It handles 'turtles' — small values stuck near the right end — much faster than plain bubble sort, because the backward pass carries them left in one sweep.",
      code: [
        "start = 0; end = n - 1; swapped = true",
        "while swapped and start < end",
        "  swapped = false",
        "  for i = start to end - 1",
        "    if a[i] > a[i + 1]: swap; swapped = true",
        "  mark a[end] as sorted; end = end - 1",
        "  for i = end - 1 down to start",
        "    if a[i] > a[i + 1]: swap; swapped = true",
        "  mark a[start] as sorted; start = start + 1",
        "array is sorted"
      ],
      run: cocktailSort
    },
    {
      id: "comb",
      name: "Comb Sort",
      shortName: "Comb",
      group: "comparison",
      groupLabel: "Comparison sort",
      family: "Exchange",
      best: "O(n log n)",
      average: "O(n log n)",
      worst: "O(n²)",
      space: "O(1)",
      stable: false,
      inPlace: true,
      blurb: "Like bubble sort, but the compared values start far apart. The gap shrinks by a factor of 1.3 each pass until it reaches 1, at which point it finishes like a bubble pass.",
      tip: "Closing big gaps early gets small values away from the end quickly, which is bubble sort's weak spot. Shrinking by 1.3 is the classic, well-tested choice.",
      code: [
        "gap = n; swapped = true",
        "while gap > 1 or swapped",
        "  gap = max(1, floor(gap / 1.3))",
        "  swapped = false",
        "  for i = 0 to n - gap - 1",
        "    if a[i] > a[i + gap]",
        "      swap a[i], a[i + gap]; swapped = true",
        "array is sorted"
      ],
      run: combSort
    },
    {
      id: "gnome",
      name: "Gnome Sort",
      shortName: "Gnome",
      group: "comparison",
      groupLabel: "Comparison sort",
      family: "Exchange",
      best: "O(n)",
      average: "O(n²)",
      worst: "O(n²)",
      space: "O(1)",
      stable: true,
      inPlace: true,
      blurb: "Walk along the array like a garden gnome. If the current pair is in order, take one step forward; otherwise swap the pair and step back to check the previous pair again.",
      tip: "One of the simplest sorting algorithms to remember and code. It is stable and linear on already sorted input, but random data sends it on a lot of backtracking walks.",
      code: [
        "pos = 0",
        "while pos < n",
        "  if pos = 0 or a[pos] >= a[pos - 1]",
        "    pos = pos + 1",
        "  else",
        "    swap a[pos], a[pos - 1]",
        "    pos = pos - 1",
        "array is sorted"
      ],
      run: gnomeSort
    },
    {
      id: "oddeven",
      name: "Odd-Even Sort",
      shortName: "Odd-Even",
      group: "comparison",
      groupLabel: "Comparison sort",
      family: "Exchange",
      best: "O(n)",
      average: "O(n²)",
      worst: "O(n²)",
      space: "O(1)",
      stable: true,
      inPlace: true,
      blurb: "Also called brick sort. Compare and swap adjacent pairs at odd indexes (1, 2), (3, 4), … on one pass, then even indexes (0, 1), (2, 3), … on the next, and alternate until a whole round makes no swaps.",
      tip: "Pairs inside one phase never overlap, so the phases can run in parallel on hardware. That is why odd-even sort shows up in parallel sorting networks and GPU demos.",
      code: [
        "sorted = false",
        "while not sorted",
        "  sorted = true",
        "  for i = 1, 3, 5, ... while i + 1 < n",
        "    if a[i] > a[i + 1]: swap; sorted = false",
        "  for i = 0, 2, 4, ... while i + 1 < n",
        "    if a[i] > a[i + 1]: swap; sorted = false",
        "array is sorted"
      ],
      run: oddEvenSort
    },
    {
      id: "counting",
      name: "Counting Sort",
      shortName: "Counting",
      group: "non-comparison",
      groupLabel: "Non-comparison sort",
      family: "Counting",
      best: "O(n + k)",
      average: "O(n + k)",
      worst: "O(n + k)",
      space: "O(n + k)",
      stable: true,
      inPlace: false,
      blurb: "Skip comparisons entirely. Count how many times each value appears, work out where each value's block starts in the output, and place every value straight into its block from left to right.",
      tip: "Runs in O(n + k), where k is the range of possible values (0 to 99 here). That is a poor fit when values span a huge range, because the counts table has to cover every possible value.",
      code: [
        "max = largest value in a",
        "counts = an array of max + 1 zeros",
        "for each value x in a: counts[x] += 1",
        "starts = running totals of counts",
        "output = an array of n empty slots",
        "for i = 0 to n - 1",
        "  x = a[i]",
        "  output[starts[x]] = x",
        "  starts[x] += 1",
        "copy output back into a",
        "array is sorted"
      ],
      run: countingSort
    },
    {
      id: "radix",
      name: "Radix Sort",
      shortName: "Radix",
      group: "non-comparison",
      groupLabel: "Non-comparison sort",
      family: "Distribution",
      best: "O(d(n + b))",
      average: "O(d(n + b))",
      worst: "O(d(n + b))",
      space: "O(n + b)",
      stable: true,
      inPlace: false,
      blurb: "Sort by one decimal digit at a time, starting with the ones digit and moving left. Each pass distributes values into 10 buckets, then pours buckets 0 through 9 back into the array in order.",
      tip: "No comparisons are made. Stable passes are essential: the tens pass must preserve the order that the ones pass created. Here d is the number of digits and b is the base (10).",
      code: [
        "max = largest value in a",
        "for place = 1, 10, 100, ... (one pass per digit)",
        "  buckets = 10 empty lists",
        "  for each x in a: add x to buckets[(x // place) % 10]",
        "  pour buckets 0 through 9 back into a in order",
        "array is sorted"
      ],
      run: radixSort
    }
  ];

  window.SORT_ALGORITHMS = SORT_ALGORITHMS;
})();
