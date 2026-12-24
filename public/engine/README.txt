STOCKFISH, THE CHESS ENGINE IN THIS FOLDER

Prism Chess uses Stockfish 19 for normal chess. Stockfish is a program of its own,
made by the Stockfish developers. It is free software under the GNU General Public
License, version 3. You may use, study, share and change it under that license, and
it comes with no warranty. The full license is in COPYING.txt.

stockfish-19-lite-single.js      the engine, unchanged
stockfish-19-lite-single.wasm    the engine, unchanged
stockfish.js-19.0.2-source.tar.gz    its source code and build instructions
AUTHORS.txt                      the people who wrote it
COPYING.txt                      the license

Where it comes from
  Package:  stockfish 19.0.2 on npm
  Source:   https://github.com/nmrugg/stockfish.js (tag v19.0.2)
  Based on: https://github.com/official-stockfish/Stockfish
  Network:  nn-61e7af4bb97d.nnue by Chris Bao (sscg13), built into the .wasm file
            https://tests.stockfishchess.org/nns?network_name=nn-61e7af4bb97d

Prism Chess itself is a separate program under the MIT license. It starts Stockfish
in its own worker and talks to it only in lines of text.
