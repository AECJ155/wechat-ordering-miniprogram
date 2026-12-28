const { fenToYuan } = require('../../utils/format');

Component({
  properties: {
    show: { type: Boolean, value: false },
    dish: { type: Object, value: {} },
  },
  data: {
    specOptions: [],
    selectedIndex: 0,
    qty: 1,
    maxQty: 99,
    note: '',
    currentPriceText: '0.00',
  },
  observers: {
    'dish': function (dish) {
      if (!dish || !dish.id) return;
      const specs = Array.isArray(dish.specs) ? dish.specs : [];
      const specOptions = specs.map((spec) =>
        Object.assign({}, spec, { priceText: fenToYuan(spec.priceDelta || 0) })
      );
      const delta = specOptions.length > 0 ? (specOptions[0].priceDelta || 0) : 0;
      this.setData({
        specOptions: specOptions,
        selectedIndex: 0,
        qty: 1,
        note: '',
        maxQty: Math.max(1, Math.min(99, dish.stock || 99)),
        currentPriceText: fenToYuan((dish.price || 0) + delta),
      });
    },
  },
  methods: {
    onSelectSpec(event) {
      const index = Number(event.currentTarget.dataset.index);
      const dish = this.data.dish;
      const delta = this.data.specOptions[index] ? (this.data.specOptions[index].priceDelta || 0) : 0;
      this.setData({
        selectedIndex: index,
        currentPriceText: fenToYuan((dish.price || 0) + delta),
      });
    },
    onQtyChange(event) {
      this.setData({ qty: event.detail.value });
    },
    onNoteInput(event) {
      this.setData({ note: event.detail.value });
    },
    onClose() {
      this.triggerEvent('close');
    },
    onConfirm() {
      const spec = this.data.specOptions[this.data.selectedIndex];
      this.triggerEvent('confirm', {
        dishId: this.data.dish.id,
        specId: spec ? spec.id : '',
        qty: this.data.qty,
        note: this.data.note,
      });
    },
  },
});
