require('dotenv').config();
const express = require('express');
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(express.json());
app.use(express.static('public'));

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);


const cache = {};
const ONE_HOUR = 60 * 60 * 1000;

app.get('/api/critters/:type', async (req, res) => {
  const allowed = ['fish', 'bugs', 'sea'];
  const type = req.params.type;

  if (!allowed.includes(type)) {
    res.status(400).send({ message: 'Unknown critter type' });
    return;
  }

  if (cache[type] && Date.now() - cache[type].time < ONE_HOUR) {
    res.send(cache[type].data);
    return;
  }

  try {
    const response = await fetch(`https://api.nookipedia.com/nh/${type}`, {
      headers: { 'X-API-KEY': process.env.NOOKIPEDIA_KEY }
    });

    if (!response.ok) {
      const body = await response.text();
      console.log(`Nookipedia error ${response.status}: ${body}`);
      res.status(500).send({ message: 'Could not load critters' });
      return;
    }

    const data = await response.json();
    cache[type] = { data, time: Date.now() };
    res.send(data);
  } catch (err) {
    console.log(`Fetch failed: ${err.message}`);
    res.status(500).send({ message: 'Could not load critters' });
  }
});



app.get('/collection/:userId', async (req, res) => {
  const { data, error } = await supabase
    .from('collections')
    .select()
    .eq('user_id', req.params.userId);

  if (error) {
    console.log(`Error: ${error.message}`);
    res.status(500).send({ message: 'Could not load collection' });
    return;
  }
  res.send(data);
});

app.post('/collection', async (req, res) => {
  const { userId, type, name } = req.body;

  if (!userId || !type || !name) {
    res.status(400).send({ message: 'Missing userId, type, or name' });
    return;
  }

  const { data: existing, error: findError } = await supabase
    .from('collections')
    .select()
    .eq('user_id', userId)
    .eq('critter_type', type)
    .eq('critter_name', name);

  if (findError) {
    console.log(`Error: ${findError.message}`);
    res.status(500).send({ message: 'Could not save' });
    return;
  }

  if (existing.length > 0) {
    res.send(existing);
    return;
  }

  const { data, error } = await supabase
    .from('collections')
    .insert([{ user_id: userId, critter_type: type, critter_name: name }])
    .select();

  if (error) {
    console.log(`Error: ${error.message}`);
    res.status(500).send({ message: 'Could not save' });
    return;
  }
  res.send(data);
});


app.delete('/collection', async (req, res) => {
  const { userId, type, name } = req.body;

  if (!userId || !type || !name) {
    res.status(400).send({ message: 'Missing userId, type, or name' });
    return;
  }

  const { error } = await supabase
    .from('collections')
    .delete()
    .eq('user_id', userId)
    .eq('critter_type', type)
    .eq('critter_name', name);

  if (error) {
    console.log(`Error: ${error.message}`);
    res.status(500).send({ message: 'Could not remove' });
    return;
  }
  res.send({ message: 'Removed' });
});

app.listen(3000, () => console.log('Running on port 3000'));
module.exports = app;