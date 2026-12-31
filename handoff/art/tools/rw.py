import sys; from v5 import *; import preview as p
i=sys.argv[1]; tall4(i); wide4(i); K=dict(dark=True,fill='loading_bar_frost_fill'); T='title-v3-roman-steel'
p.comp(f'loading_redraw{i}_tall',T,0,**K).save(f'rt{i}.png'); p.comp(f'loading_redraw{i}_wide',T,0,**K).save(f'rw{i}.png')
