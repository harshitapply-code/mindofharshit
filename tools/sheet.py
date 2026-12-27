import sys
from PIL import Image
out,cols,w,*f=sys.argv[1:];cols=int(cols);w=int(w)
im=[Image.open(x).convert('RGB') for x in f];im=[i.resize((w,i.height*w//i.width)) for i in im];h=max(i.height for i in im)
o=Image.new('RGB',(w*cols,h*-(-len(im)//cols)))
for k,i in enumerate(im):o.paste(i,(k%cols*w,k//cols*h))
o.save(out)
