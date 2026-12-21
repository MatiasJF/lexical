/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 */

// @vitest-environment node

import {buildEditorFromExtensions} from '@lexical/extension';
import {
  $createTableNodeWithDimensions,
  $createTableSelectionFrom,
  $deleteTableColumnAtSelection,
  $isTableCellNode,
  $isTableNode,
  $isTableRowNode,
  $mergeCells,
  TableExtension,
  type TableNode,
} from '@lexical/table';
import {
  $createTextNode,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $setSelection,
  defineExtension,
} from 'lexical';
import {assert, describe, expect, test} from 'vitest';

// $deleteTableColumnAtSelection deletes every column that the anchor and focus
// cells cover. Afterwards it moves the selection to the cell just past those
// columns, which must be found from both cells' spans: when only one of them
// is used, a wider merged cell can put the selection on a deleted cell.

type Cell = [row: number, child: number];
interface Case {
  name: string;
  merge: Cell[];
  anchor: Cell;
  focus: Cell;
  expected: {rows: string[]; selected: string};
}

// Every case starts from a 2x3 table:
// A1 | B1 | C1
// A2 | B2 | C2
const cases: Case[] = [
  {
    anchor: [0, 0],
    expected: {rows: ['C1', 'C2'], selected: 'C2'},
    focus: [1, 0],
    merge: [
      [0, 0],
      [0, 1],
    ],
    name: 'anchor on a merged cell, focus below its first column',
  },
  {
    anchor: [1, 0],
    expected: {rows: ['C1', 'C2'], selected: 'C1'},
    focus: [0, 0],
    merge: [
      [0, 0],
      [0, 1],
    ],
    name: 'focus on a merged cell, anchor below its first column',
  },
  {
    anchor: [1, 0],
    expected: {rows: ['C1', 'C2'], selected: 'C2'},
    focus: [1, 1],
    merge: [],
    name: 'two cells of a table without merged cells',
  },
  {
    anchor: [0, 1],
    expected: {rows: ['A1', 'A2'], selected: 'A2'},
    focus: [1, 1],
    merge: [
      [0, 1],
      [0, 2],
    ],
    name: 'anchor on a merged cell in the last columns',
  },
];

function $table(): TableNode {
  const table = $getRoot().getFirstChild();
  assert($isTableNode(table), 'expected a TableNode');
  return table;
}

function $cellAt(table: TableNode, [row, child]: Cell) {
  const rowNode = table.getChildAtIndex(row);
  assert($isTableRowNode(rowNode), 'expected a TableRowNode');
  const cell = rowNode.getChildAtIndex(child);
  assert($isTableCellNode(cell), 'expected a TableCellNode');
  return cell;
}

function run(c: Case) {
  using editor = buildEditorFromExtensions(
    defineExtension({
      dependencies: [TableExtension],
      name: 'delete-column-merged-selection-host',
      theme: {tableScrollableWrapper: ''},
    }),
  );
  editor.update(
    () => {
      const table = $createTableNodeWithDimensions(2, 3, false);
      $getRoot().clear().append(table);
      for (let row = 0; row < 2; row++) {
        for (let column = 0; column < 3; column++) {
          const paragraph = $cellAt(table, [row, column]).getFirstChild();
          assert($isElementNode(paragraph), 'expected a paragraph');
          paragraph.append(
            $createTextNode(String.fromCharCode(65 + column) + (row + 1)),
          );
        }
      }
      if (c.merge.length > 0) {
        $mergeCells(c.merge.map(cell => $cellAt(table, cell)));
      }
    },
    {discrete: true},
  );
  editor.update(
    () => {
      const table = $table();
      $setSelection(
        $createTableSelectionFrom(
          table,
          $cellAt(table, c.anchor),
          $cellAt(table, c.focus),
        ),
      );
      $deleteTableColumnAtSelection();
    },
    {discrete: true},
  );
  return editor.read(() => {
    const selection = $getSelection();
    assert($isRangeSelection(selection), 'expected a RangeSelection');
    return {
      rows: $table()
        .getChildren()
        .map(row => row.getTextContent().split(/\n+/).join(' ').trim()),
      selected: selection.anchor.getNode().getTextContent(),
    };
  });
}

describe('$deleteTableColumnAtSelection with a merged cell', () => {
  test.each(cases)('$name', c => {
    expect(run(c)).toEqual(c.expected);
  });
});
