# lines of "level stage n depth slack json" on stdin, four at a time
xargs -P4 -d'\n' -I{} bash -c 'node games.js {}'
