Component({
  properties: {
    dish: { type: Object, value: {} },
  },
  methods: {
    onAdd() {
      const dish = this.data.dish;
      if (!dish || dish.soldOut) return;
      this.triggerEvent('add', { dish: dish });
    },
  },
});
