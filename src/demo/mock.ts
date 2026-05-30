// Fake data for the skin lab. No backend, no DB — pure props.

export const ME = {
  name: 'Aditya Phanidar',
  username: 'aditya',
  alias: 'phani',
  bio: 'CTO @ CROSSOUL · building the bridge between campus and cafe',
  avatar: 'https://i.pravatar.cc/200?img=12',
  cover: 'https://images.unsplash.com/photo-1521017432531-fbd92d768814?w=800&q=70',
  stats: { posts: 32, connections: 10, visits: 9, stamps: 6 },
}

export const POSTS = [
  { id: 'p1', name: 'Ariyan', user: 'ariyan', avatar: 'https://i.pravatar.cc/100?img=33', time: '2h',
    text: 'anyone else living in the library this week or just me', likes: 12, comments: 4 },
  { id: 'p2', name: 'Harshini', user: 'harshu', avatar: 'https://i.pravatar.cc/100?img=45', time: '5h',
    text: 'found the best filter coffee near campus. dm for the spot.', likes: 28, comments: 9, media: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=600&q=70' },
  { id: 'p3', name: 'Kishan', user: 'kishan', avatar: 'https://i.pravatar.cc/100?img=68', time: '1d', tag: 'POLL',
    text: 'best study spot on campus?', likes: 5, comments: 2,
    poll: [ { t: 'Library 3rd floor', v: 18 }, { t: 'The lawn', v: 7 }, { t: 'Cafe corner', v: 22 } ] },
  { id: 'p4', name: 'Anon', user: 'whisper', avatar: '', time: '3h', tag: 'CONFESSION', anon: true,
    text: 'i pretend to study at cafes but i just people-watch. no regrets.', likes: 41, comments: 12 },
]

export const STAMPS = [
  { id: 's1', label: 'PURE CHAOS', tag: 'agent of disorder', no: '005', img: 'https://i.imgflip.com/1ur9b0.jpg' },
  { id: 's2', label: 'TO DIE FOR', tag: 'certified meal', no: '001', img: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=400&q=70' },
  { id: 's3', label: 'FREEDOM', tag: 'tastes good', no: '012', img: 'https://i.imgflip.com/4t0m5.jpg' },
  { id: 's4', label: 'WEEEE', tag: 'great power', no: '008', img: 'https://i.imgflip.com/26am.jpg' },
]

export const CONVERSATIONS = [
  { id: 'cv1', name: 'Ariyan', user: 'ariyan', avatar: 'https://i.pravatar.cc/100?img=33', last: 'legend', time: '1:43', unread: 2 },
  { id: 'cv2', name: 'Harshini', user: 'harshu', avatar: 'https://i.pravatar.cc/100?img=45', last: 'sent a stamp', time: '12:10', unread: 0 },
  { id: 'cv3', name: 'Kishan', user: 'kishan', avatar: 'https://i.pravatar.cc/100?img=68', last: 'see you at 5', time: 'Mon', unread: 0 },
]

export const CHATS = [
  { id: 'm1', mine: false, text: 'yo did you finish the deck', time: '1:42 PM' },
  { id: 'm2', mine: true, text: 'almost. one slide left', time: '1:43 PM' },
  { id: 'm3', mine: false, text: 'legend', time: '1:43 PM' },
  { id: 'm4', mine: true, stamp: STAMPS[0], time: '1:44 PM' },
  { id: 'm5', mine: false, text: 'HAHA perfect', time: '1:45 PM' },
]

export const CONNECTIONS = [
  { id: 'c1', name: 'Ariyan', user: 'ariyan', avatar: 'https://i.pravatar.cc/100?img=33', mutual: true },
  { id: 'c2', name: 'Harshini', user: 'harshu', avatar: 'https://i.pravatar.cc/100?img=45', mutual: true },
  { id: 'c3', name: 'Kishan', user: 'kishan', avatar: 'https://i.pravatar.cc/100?img=68', mutual: false },
]

export const CIRCLES = [
  { id: 'cir1', name: 'CS Night Owls', members: 42, color: '#FFE600', desc: 'late-night code + chaos' },
  { id: 'cir2', name: 'Filter Coffee Club', members: 88, color: '#2B4FFF', desc: 'we rate every cafe' },
  { id: 'cir3', name: 'Design Crew', members: 17, color: '#FF5CA8', desc: 'figma till 3am' },
  { id: 'cir4', name: 'Hostel Block C', members: 120, color: '#16A34A', desc: 'the real campus news' },
]

export const CAFES = [
  { id: 'cf1', name: 'Brew & Bytes', area: '200m · Campus Gate', rating: 4.6, reviews: 128, price: '₹₹', cover: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=600&q=70', tags: ['Wifi', 'Quiet', 'Outlets'] },
  { id: 'cf2', name: 'The Filter Room', area: '450m · MG Road', rating: 4.8, reviews: 342, price: '₹₹', cover: 'https://images.unsplash.com/photo-1453614512568-c4024d13c247?w=600&q=70', tags: ['Filter Coffee', 'Cozy'] },
  { id: 'cf3', name: 'Late Night Grind', area: '1.2km · Tech Park', rating: 4.3, reviews: 76, price: '₹₹₹', cover: 'https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=600&q=70', tags: ['24/7', 'Loud', 'Groups'] },
]

export const NOTIFS = [
  { id: 'n1', type: 'like', name: 'Ariyan', text: 'liked your post', time: '2m', avatar: 'https://i.pravatar.cc/100?img=33' },
  { id: 'n2', type: 'connect', name: 'Harshini', text: 'wants to connect', time: '1h', avatar: 'https://i.pravatar.cc/100?img=45' },
  { id: 'n3', type: 'mention', name: 'Kishan', text: 'mentioned you in CS Night Owls', time: '3h', avatar: 'https://i.pravatar.cc/100?img=68' },
  { id: 'n4', type: 'cafe', name: 'Brew & Bytes', text: 'confirmed your reservation · 5:00 PM', time: '5h', avatar: '' },
  { id: 'n5', type: 'poll', name: 'Kishan', text: 'voted on your poll', time: '1d', avatar: 'https://i.pravatar.cc/100?img=68' },
]
