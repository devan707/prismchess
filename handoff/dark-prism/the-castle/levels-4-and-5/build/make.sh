# rebuilds the whole page: rules, screen, style
cd /home/user/check && python3 build.py && python3 thrones-page.py && python3 css.py && python3 - <<'P'
p='/home/user/throne/page/index.html';h=open(p).read()
P
sed -e '/^p=.*index.html/,$d' thrones-css.py > /tmp/tc.py && python3 /tmp/tc.py && python3 story.py && node --check /home/user/throne/page/game.js && bash /home/user/throne/test/preview.sh > /dev/null && echo made
