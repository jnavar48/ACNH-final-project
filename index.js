require('dotenv').config();
const express = require('express');
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(express.json());
app.use(express.static('public'));

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);

// GET: load one user's collection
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

// POST: save a collected critter
app.post('/collection', async (req, res) => {
  const { userId, type, name } = req.body;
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

app.listen(3000, () => console.log('Running on port 3000'));
module.exports = app;