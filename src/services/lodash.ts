// Only the lodash functions this app uses: the whole library was 73 KB of
// the download for seven of its functions.
import clone from 'lodash/clone';
import cloneDeep from 'lodash/cloneDeep';
import filter from 'lodash/filter';
import isEqual from 'lodash/isEqual';
import map from 'lodash/map';
import orderBy from 'lodash/orderBy';
import pickBy from 'lodash/pickBy';

export const _ = { clone, cloneDeep, filter, isEqual, map, orderBy, pickBy };
