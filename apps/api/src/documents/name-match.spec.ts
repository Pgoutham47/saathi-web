import { namesMatch, soundKey } from './name-match.js';

describe('Name matching', () => {
  it.each([
    ['Lakshmi Ramesh', 'Lakshmi Ramesh'],
    ['LAKSHMI R', 'Lakshmi Ramesh'],
    ['R. Lakshmi', 'Lakshmi Ramesh'],
    ['Smt. Lakshmi Ramesh', 'lakshmi ramesh'],
    ['Lakshmi', 'Lakshmi Ramesh Gowda'],
    ['Lakshmee Ramesh', 'Lakshmi Ramesh'],
    ['Lakhsmi Ramesh', 'Lakshmi Ramesh'],
    ['Laxmi Ramesh', 'Lakshmi Ramesh'],
    ['Sunitha Devi', 'Sunita Devi'],
    ['Shivanna', 'Sivanna'],
    ['Manjunatha K', 'Manjunath K'],
    ['Ashwini Gowda', 'Aswini Gowda'],
    ['Lakshmi W/O Ramesh', 'Lakshmi'],
    ['LAKSHMI D R', 'Lakshmi Devi R'],
    ['Lakshmi Ramesh', 'Lakshmi R Gowda'],
  ])('%s matches %s', (a, b) => {
    expect(namesMatch(a, b)).toBe(true);
  });

  it.each([
    ['Suresh Kumar', 'Lakshmi Ramesh'],
    ['Lakshmi Ramesh', 'Savitha Ramesh'],
    ['R', 'Ramesh'],
    ['', 'Lakshmi'],
    // One letter off is a different person, not a spelling.
    ['Ramesh Kumar', 'Rajesh Kumar'],
    ['Kavita Devi', 'Savita Devi'],
    // A surname alone is not her name.
    ['Kumar', 'Ramesh Kumar'],
    ['Devi', 'Lakshmi Devi'],
    // One initial can't stand for a word that is already matched.
    ['R Ramesh', 'Ramesh Kumar'],
    // The husband's name after W/O is not hers.
    ['Ramesh', 'Lakshmi W/O Ramesh'],
  ])('%s does not match %s', (a, b) => {
    expect(namesMatch(a, b)).toBe(false);
  });

  it('spellings of one name sound the same', () => {
    expect(new Set(['lakshmi', 'laxmi', 'lakshmee'].map(soundKey)).size).toBe(1);
    expect(soundKey('ramesh')).not.toBe(soundKey('rajesh'));
  });
});
