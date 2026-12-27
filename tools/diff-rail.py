from PIL import Image,ImageChops
import glob
fail=0
for path in sorted(glob.glob('*-normal.png')):
 a,b,c,d=[Image.open(path.replace('normal',k)).convert('RGB') for k in ('normal','visible','again','absent')]
 def report(a,b):
  diff=ImageChops.difference(a,b)
  return (diff.getbbox(),max(y for x,y in diff.getextrema()))
 print(path,a.size,report(a,b),report(a,c),report(c,b),report(b,d))
 if report(a,b)[0] or report(a,c)[0] or not report(b,d)[0]:fail+=1
assert len(glob.glob('*-normal.png'))==16 and not fail