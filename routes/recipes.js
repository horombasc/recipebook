// routes/recipes.js
const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const controller = require('../controllers/recipesController');

// Public
router.get('/', controller.listRecipes); // ?q=search
router.get('/:id', controller.getRecipe);

// Protected
router.post('/', authenticateToken, controller.createRecipe);
router.put('/:id', authenticateToken, controller.updateRecipe);
router.delete('/:id', authenticateToken, controller.deleteRecipe);

module.exports = router;
