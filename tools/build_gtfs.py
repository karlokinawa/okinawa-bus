"""Build compact direct-routing data from the two publicly licensed OTTOP feeds.
Usage: PYTHONPATH=<pykakasi installed> python tools/build_gtfs.py /path/to/zips .
"""
import csv, io, zipfile, pathlib, json, sys, datetime, collections, re, gzip
from pykakasi import kakasi
K = kakasi()
known = {
 '吉原入口': ('よしはらいりぐち','Yoshihara Iriguchi'),
 'コザ': ('こざ','Koza'), '胡屋': ('ごや','Goya'),
 '中部病院前': ('ちゅうぶびょういんまえ','Chūbu Byōin Mae'),
 '那覇空港': ('なはくうこう','Naha Kūkō'),
}
sources = [
 ('okinawa','沖縄バス（株）','https://api3.ottop.org/download/gtfs/ooXuXei4op7y/2360001000457'),
 ('toyo','東陽バス（株）','https://api3.ottop.org/download/gtfs/ooXuXei4op7y/2360001015810')]
def t(s):
 h,m,ss=map(int,s.split(':')); return h*3600+m*60+ss
def rows(z,n):
 try:return list(csv.DictReader(io.StringIO(z.read(n+'.txt').decode('utf-8-sig'))))
 except KeyError:return []
def readings(s):
 if s in known:return (*known[s],0)
 p=K.convert(s)
 return (''.join(x['hira'] for x in p),' '.join(x['hepburn'] for x in p).title(),1)
def build(path, label, url):
 with zipfile.ZipFile(path) as z:
  info=rows(z,'feed_info')[0]
  stops=[]; stopidx={}
  for r in rows(z,'stops'):
   if r.get('location_type','0') not in ('','0'): continue
   try: coord=[round(float(r['stop_lat']),6),round(float(r['stop_lon']),6)]
   except ValueError:continue
   s=r['stop_name']; k,rom,approx=readings(s)
   stopidx[r['stop_id']]=len(stops);stops.append([s,k,rom,*coord,approx])
  routes=[]; rid={}
  for r in rows(z,'routes'):
   if r['route_type']!='3': continue
   rid[r['route_id']]=len(routes);routes.append([r['route_short_name'],r['route_long_name']])
  calendars=collections.defaultdict(lambda:[None,{}])
  for r in rows(z,'calendar'):
   calendars[r['service_id']][0]=[int(r['start_date']),int(r['end_date']),''.join(r[d] for d in ('monday','tuesday','wednesday','thursday','friday','saturday','sunday'))]
  for r in rows(z,'calendar_dates'):calendars[r['service_id']][1][r['date']]=int(r['exception_type'])
  services=list(calendars.values()); sid={s:i for i,s in enumerate(calendars)}
  times=collections.defaultdict(list)
  for r in rows(z,'stop_times'):
   times[r['trip_id']].append(r)
  freq={r['trip_id'] for r in rows(z,'frequencies')}
  patterns=[]; pattern_ids={}; trips=[]
  for tr in rows(z,'trips'):
   if tr['trip_id'] in freq or tr['route_id'] not in rid or tr['service_id'] not in sid:continue
   rs=sorted(times[tr['trip_id']],key=lambda r:int(r['stop_sequence']))
   if len(rs)<2 or any(r['stop_id'] not in stopidx or not r['arrival_time'] or not r['departure_time'] for r in rs):continue
   start=t(rs[0]['departure_time'])
   pat=[rid[tr['route_id']],tr.get('trip_headsign') or stops[stopidx[rs[-1]['stop_id']]][0],
     [[stopidx[r['stop_id']],t(r['arrival_time'])-start,t(r['departure_time'])-start,int(r.get('pickup_type') or 0),int(r.get('drop_off_type') or 0)] for r in rs]]
   key=json.dumps(pat,ensure_ascii=False,separators=(',',':'))
   if key not in pattern_ids:pattern_ids[key]=len(patterns);patterns.append(pat)
   trips.append([pattern_ids[key],sid[tr['service_id']],start])
  return dict(operator=label,url=url,start=info['feed_start_date'],end=info['feed_end_date'],stops=stops,routes=routes,services=services,patterns=patterns,trips=trips)
out=pathlib.Path(sys.argv[2]);out.mkdir(exist_ok=True)
for name,label,url in sources:
 data=build(pathlib.Path(sys.argv[1])/(name+'.zip'),label,url)
 p=out/('gtfs-'+name+'.json');p.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
 (out/(p.name+".gz")).write_bytes(gzip.compress(p.read_bytes(),compresslevel=9,mtime=0))
 print(name, len(data['stops']),len(data['patterns']),len(data['trips']),p.stat().st_size)
